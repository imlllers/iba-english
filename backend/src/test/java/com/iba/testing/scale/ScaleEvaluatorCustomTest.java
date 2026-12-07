package com.iba.testing.scale;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.iba.testing.attempt.Answer;
import com.iba.testing.attempt.TestAttempt;
import com.iba.testing.test.TestVersion;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ScaleEvaluatorCustomTest {

    private final ObjectMapper mapper = new ObjectMapper();
    private final ScaleEvaluator evaluator = new ScaleEvaluator(mapper);

    @Test
    void customUsesRawTotalsAndPercentLevels() {
        ObjectNode scale = mapper.createObjectNode();
        scale.put("title", "My");
        scale.putArray("sections").addObject().put("name", "Ignored");
        ArrayNode levels = scale.putArray("levels");
        levels.addObject().put("label", "B1").put("min", 50).put("max", 69);
        levels.addObject().put("label", "B2").put("min", 70).put("max", 100);

        UUID q1 = UUID.randomUUID();
        ObjectNode section = mapper.createObjectNode();
        section.put("id", "sec-1");
        section.put("title", "Part 1");
        section.put("sectionType", "CUSTOM");
        ArrayNode questions = section.putArray("questions");
        ObjectNode question = questions.addObject();
        question.put("id", q1.toString());
        question.put("type", "SINGLE_CHOICE");
        ObjectNode content = mapper.createObjectNode();
        content.putArray("sections").add(section);

        ObjectNode settings = mapper.createObjectNode();
        settings.put("examType", "CUSTOM");
        ObjectNode binding = settings.putObject("scoreScale");
        binding.set("scale", scale);
        binding.putArray("sections");

        TestVersion version = new TestVersion();
        version.setContentSnapshot(content);
        version.setSettingsSnapshot(settings);

        TestAttempt attempt = new TestAttempt();
        attempt.setTestVersion(version);

        Answer answer = new Answer();
        answer.setQuestionId(q1);
        answer.setAwardedScore(BigDecimal.valueOf(6));
        answer.setMaxScore(BigDecimal.valueOf(10));
        answer.setNeedsReview(false);

        ObjectNode result = evaluator.evaluate(attempt, List.of(answer));
        assertEquals(6, result.path("total").asDouble(), 1e-9);
        assertEquals(10, result.path("totalMax").asDouble(), 1e-9);
        assertEquals("B1", result.path("level").asText());
        assertEquals(1, result.path("sections").size());
        assertTrue(result.path("sections").get(0).path("score").isNull());
        assertEquals(6, result.path("sections").get(0).path("raw").asDouble(), 1e-9);
    }
}