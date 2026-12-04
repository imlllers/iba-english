package com.iba.testing.test;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.iba.testing.common.Tokens;
import com.iba.testing.common.exception.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class TestAccessService {

    private final TestAccessRepository accesses;
    private final ObjectMapper mapper;
    private final Clock clock;

    public TestAccessService(TestAccessRepository accesses, ObjectMapper mapper, Clock clock) {
        this.accesses = accesses;
        this.mapper = mapper;
        this.clock = clock;
    }

    public List<TestAccess> listByTest(UUID testId) {
        return accesses.findByTestIdOrderByAvailableFromAsc(testId);
    }

    public TestAccess requireOwned(UUID accessId, UUID ownerId) {
        return accesses.findByIdAndTestOwnerId(accessId, ownerId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Запись в календаре не найдена"));
    }

    public String accessStatus(ExamTest test) {
        if (test.getStatus() != TestStatus.PUBLISHED) {
            return "DRAFT";
        }
        OffsetDateTime now = OffsetDateTime.now(clock);
        boolean open = false;
        boolean scheduled = false;
        for (TestAccess access : listByTest(test.getId())) {
            if (access.getPublicToken() == null) {
                continue;
            }
            if (isOpen(access, now)) {
                open = true;
            } else if (access.getAvailableFrom().isAfter(now)) {
                scheduled = true;
            }
        }
        if (open) {
            return "OPEN";
        }
        if (scheduled) {
            return "SCHEDULED";
        }
        return "CLOSED";
    }

    public TestAccess pickDisplayAccess(List<TestAccess> list) {
        OffsetDateTime now = OffsetDateTime.now(clock);
        return list.stream()
                .filter(access -> access.getPublicToken() != null)
                .filter(access -> isOpen(access, now))
                .findFirst()
                .or(() -> list.stream()
                        .filter(access -> access.getPublicToken() != null)
                        .filter(access -> access.getAvailableFrom().isAfter(now))
                        .min(Comparator.comparing(TestAccess::getAvailableFrom)))
                .or(() -> list.stream()
                        .filter(access -> access.getPublicToken() != null)
                        .max(Comparator.comparing(TestAccess::getAvailableUntil)))
                .orElse(null);
    }

    public int extraAccessCount(List<TestAccess> list, TestAccess displayed) {
        if (displayed == null) {
            return 0;
        }
        long total = list.stream().filter(access -> access.getPublicToken() != null).count();
        return (int) Math.max(0, total - 1);
    }

    public ObjectNode toJson(TestAccess access) {
        ObjectNode node = mapper.createObjectNode();
        node.put("id", access.getId().toString());
        node.put("testId", access.getTest().getId().toString());
        node.put("availableFrom", access.getAvailableFrom().toString());
        node.put("availableUntil", access.getAvailableUntil().toString());
        if (access.getPublicToken() != null) {
            node.put("publicToken", access.getPublicToken());
        } else {
            node.putNull("publicToken");
        }
        return node;
    }

    public TestAccess findOpenAccess(UUID testId) {
        OffsetDateTime now = OffsetDateTime.now(clock);
        return listByTest(testId).stream()
                .filter(access -> access.getPublicToken() != null)
                .filter(access -> isOpen(access, now))
                .findFirst()
                .orElse(null);
    }

    public TestAccess createAccess(ExamTest test, OffsetDateTime from, OffsetDateTime until) {
        TestAccess access = new TestAccess();
        access.setId(UUID.randomUUID());
        access.setTest(test);
        access.setPublicToken(Tokens.random());
        access.setAvailableFrom(from);
        access.setAvailableUntil(until);
        return accesses.save(access);
    }

    public void updateDates(TestAccess access, OffsetDateTime from, OffsetDateTime until) {
        access.setAvailableFrom(from);
        access.setAvailableUntil(until);
        accesses.save(access);
    }

    public void revokeToken(TestAccess access) {
        access.setPublicToken(null);
        accesses.save(access);
    }

    public void rotateToken(TestAccess access) {
        access.setPublicToken(Tokens.random());
        accesses.save(access);
    }

    public boolean isOpen(TestAccess access, OffsetDateTime now) {
        if (access.getPublicToken() == null) {
            return false;
        }
        return !now.isBefore(access.getAvailableFrom()) && now.isBefore(access.getAvailableUntil());
    }

    public boolean isClosed(TestAccess access, OffsetDateTime now) {
        if (access == null) {
            return false;
        }
        return !now.isBefore(access.getAvailableUntil());
    }

    public void ensureParticipantWindow(TestAccess access) {
        OffsetDateTime now = OffsetDateTime.now(clock);
        if (access.getPublicToken() == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Тест не найден");
        }
        if (now.isBefore(access.getAvailableFrom())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "NOT_OPEN",
                    "Тест ещё не открыт",
                    participantWindowFields(access, true)
            );
        }
        if (!now.isBefore(access.getAvailableUntil())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CLOSED", "Срок теста истёк", participantWindowFields(access, false));
        }
    }

    private static Map<String, String> participantWindowFields(TestAccess access, boolean includeFrom) {
        Map<String, String> fields = new LinkedHashMap<>();
        if (includeFrom) {
            fields.put("availableFrom", access.getAvailableFrom().toString());
        }
        ExamTest test = access.getTest();
        String examType = test.getSettings() != null ? test.getSettings().path("examType").asText("") : "";
        if (!examType.isBlank()) {
            fields.put("examType", examType);
        }
        if (test.getExamPreset() != null && !test.getExamPreset().isBlank()) {
            fields.put("examPreset", test.getExamPreset());
        }
        return fields;
    }
}