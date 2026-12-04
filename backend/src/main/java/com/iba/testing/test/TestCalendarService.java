package com.iba.testing.test;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.iba.testing.common.exception.ApiException;
import com.iba.testing.notification.NotificationTriggers;
import com.iba.testing.user.UserAccount;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.time.format.DateTimeParseException;
import java.util.Map;
import java.util.UUID;

@Service
public class TestCalendarService {

    private final ExamTestRepository tests;
    private final TestAccessRepository testAccesses;
    private final TestAccessService accessService;
    private final ExamAccess access;
    private final ObjectMapper mapper;
    private final Clock clock;
    private final NotificationTriggers notificationTriggers;

    public TestCalendarService(
            ExamTestRepository tests,
            TestAccessRepository testAccesses,
            TestAccessService accessService,
            ExamAccess access,
            ObjectMapper mapper,
            Clock clock,
            NotificationTriggers notificationTriggers
    ) {
        this.tests = tests;
        this.testAccesses = testAccesses;
        this.accessService = accessService;
        this.access = access;
        this.mapper = mapper;
        this.clock = clock;
        this.notificationTriggers = notificationTriggers;
    }

    @Transactional(readOnly = true)
    public ArrayNode events(UUID ownerId, OffsetDateTime rangeFrom, OffsetDateTime rangeTo) {
        access.requireUser(ownerId);
        if (rangeFrom == null || rangeTo == null || !rangeTo.isAfter(rangeFrom)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Укажите корректный интервал");
        }
        ArrayNode array = mapper.createArrayNode();
        for (TestAccess testAccess : testAccesses.findScheduledForOwner(ownerId)) {
            ObjectNode event = toEvent(testAccess);
            OffsetDateTime from = testAccess.getAvailableFrom();
            OffsetDateTime until = testAccess.getAvailableUntil();
            if (!until.isAfter(rangeFrom) || !from.isBefore(rangeTo)) {
                continue;
            }
            array.add(event);
        }
        return array;
    }

    @Transactional(readOnly = true)
    public ArrayNode testCandidates(UUID ownerId) {
        UserAccount owner = access.requireUser(ownerId);
        ArrayNode array = mapper.createArrayNode();
        var page = tests.searchOwned(owner, TestStatus.PUBLISHED, null, "", org.springframework.data.domain.PageRequest.of(0, 10_000));
        for (ExamTest test : page) {
            boolean scheduled = accessService.listByTest(test.getId()).stream()
                    .anyMatch(item -> item.getPublicToken() != null);
            ObjectNode node = mapper.createObjectNode();
            node.put("id", test.getId().toString());
            node.put("title", test.getTitle());
            node.put("scheduled", scheduled);
            array.add(node);
        }
        return array;
    }

    @Transactional
    public ObjectNode createWindow(UUID ownerId, UUID testId, String availableFrom, String availableUntil) {
        ExamTest test = access.requireOwned(testId, ownerId);
        if (test.getStatus() != TestStatus.PUBLISHED) {
            throw new ApiException(HttpStatus.CONFLICT, "NOT_PUBLISHED", "Сначала сохраните тест в конструкторе");
        }
        OffsetDateTime from = parseRequired(availableFrom, "availableFrom");
        OffsetDateTime until = parseRequired(availableUntil, "availableUntil");
        validateWindow(from, until, true);
        TestAccess created = accessService.createAccess(test, from, until);
        OffsetDateTime now = OffsetDateTime.now(clock);
        if (!from.isAfter(now) && until.isAfter(now)) {
            notificationTriggers.reserveTestOpenedDedupe(created, from);
        }
        return toEvent(created);
    }

    @Transactional
    public ObjectNode putWindow(UUID ownerId, UUID accessId, String availableFrom, String availableUntil) {
        TestAccess testAccess = accessService.requireOwned(accessId, ownerId);
        if (testAccess.getTest().getStatus() != TestStatus.PUBLISHED) {
            throw new ApiException(HttpStatus.CONFLICT, "NOT_PUBLISHED", "Сначала сохраните тест в конструкторе");
        }
        OffsetDateTime now = OffsetDateTime.now(clock);
        OffsetDateTime currentUntil = testAccess.getAvailableUntil();
        if (currentUntil != null && !currentUntil.isAfter(now)) {
            throw new ApiException(HttpStatus.CONFLICT, "ACCESS_ENDED", "Тест уже завершён, даты изменить нельзя");
        }
        OffsetDateTime from = parseRequired(availableFrom, "availableFrom");
        OffsetDateTime until = parseRequired(availableUntil, "availableUntil");
        validateWindow(from, until, false);
        accessService.updateDates(testAccess, from, until);
        if (testAccess.getPublicToken() != null && !from.isAfter(now) && until.isAfter(now)) {
            notificationTriggers.reserveTestOpenedDedupe(testAccess, from);
        }
        return toEvent(testAccess);
    }

    @Transactional
    public void deleteWindow(UUID ownerId, UUID accessId) {
        TestAccess testAccess = accessService.requireOwned(accessId, ownerId);
        if (testAccess.getTest().getStatus() != TestStatus.PUBLISHED) {
            throw new ApiException(HttpStatus.CONFLICT, "NOT_PUBLISHED", "Сначала сохраните тест в конструкторе");
        }
        accessService.revokeToken(testAccess);
    }

    private void validateWindow(OffsetDateTime from, OffsetDateTime until, boolean newAccess) {
        if (!until.isAfter(from)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Окончание должно быть позже начала");
        }
        if (newAccess) {
            OffsetDateTime now = OffsetDateTime.now(clock);
            OffsetDateTime todayStart = now.toLocalDate().atStartOfDay().atOffset(now.getOffset());
            if (from.isBefore(todayStart)) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "VALIDATION",
                        "Нельзя планировать на прошедшие даты",
                        Map.of("availableFrom", "Нельзя планировать на прошедшие даты")
                );
            }
        }
    }

    private ObjectNode toEvent(TestAccess testAccess) {
        ExamTest test = testAccess.getTest();
        ObjectNode event = mapper.createObjectNode();
        event.put("id", testAccess.getId().toString());
        event.put("testId", test.getId().toString());
        event.put("title", test.getTitle());
        event.put("start", testAccess.getAvailableFrom().toString());
        event.put("end", testAccess.getAvailableUntil().toString());
        if (testAccess.getPublicToken() != null) {
            event.put("publicToken", testAccess.getPublicToken());
        } else {
            event.putNull("publicToken");
        }
        return event;
    }

    public static OffsetDateTime parseBound(String value) {
        if (value == null || value.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Укажите корректный интервал");
        }
        try {
            return OffsetDateTime.parse(value);
        } catch (DateTimeParseException ignored) {
        }
        try {
            return ZonedDateTime.parse(value).toOffsetDateTime();
        } catch (DateTimeParseException ignored) {
        }
        try {
            return LocalDateTime.parse(value).atOffset(ZoneOffset.UTC);
        } catch (DateTimeParseException ignored) {
        }
        try {
            return LocalDate.parse(value).atStartOfDay().atOffset(ZoneOffset.UTC);
        } catch (DateTimeParseException ignored) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Укажите корректный интервал");
        }
    }

    private static OffsetDateTime parseRequired(String value, String field) {
        if (value == null || value.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Заполните дату и время", Map.of(field, "Обязательное поле"));
        }
        try {
            return OffsetDateTime.parse(value);
        } catch (DateTimeParseException ignored) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", "Некорректная дата", Map.of(field, "Некорректная дата"));
        }
    }
}