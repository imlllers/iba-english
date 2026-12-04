package com.iba.testing.test;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.iba.testing.security.CurrentUser;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.OffsetDateTime;
import java.util.UUID;

@RestController
@RequestMapping("/api/teacher/calendar")
public class TeacherCalendarController {

    private final TestCalendarService calendar;
    private final ObjectMapper mapper;

    public TeacherCalendarController(TestCalendarService calendar, ObjectMapper mapper) {
        this.calendar = calendar;
        this.mapper = mapper;
    }

    @GetMapping
    public Object list(@RequestParam String from, @RequestParam String to) {
        UUID ownerId = CurrentUser.require().getId();
        OffsetDateTime rangeFrom = TestCalendarService.parseBound(from);
        OffsetDateTime rangeTo = TestCalendarService.parseBound(to);
        ObjectNode node = mapper.createObjectNode();
        node.set("events", calendar.events(ownerId, rangeFrom, rangeTo));
        return node;
    }

    @GetMapping("/tests")
    public Object tests() {
        return calendar.testCandidates(CurrentUser.require().getId());
    }

    @PostMapping
    public Object create(@RequestBody JsonNode body) {
        UUID testId;
        try {
            testId = UUID.fromString(body.path("testId").asText(""));
        } catch (IllegalArgumentException exception) {
            throw new com.iba.testing.common.exception.ApiException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "VALIDATION",
                    "Укажите тест"
            );
        }
        return calendar.createWindow(
                CurrentUser.require().getId(),
                testId,
                body.path("availableFrom").asText(null),
                body.path("availableUntil").asText(null)
        );
    }

    @PutMapping("/{accessId}")
    public Object put(@PathVariable UUID accessId, @RequestBody JsonNode body) {
        return calendar.putWindow(
                CurrentUser.require().getId(),
                accessId,
                body.path("availableFrom").asText(null),
                body.path("availableUntil").asText(null)
        );
    }

    @DeleteMapping("/{accessId}")
    public void delete(@PathVariable UUID accessId) {
        calendar.deleteWindow(CurrentUser.require().getId(), accessId);
    }
}