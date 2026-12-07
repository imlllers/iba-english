package com.iba.testing.test;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ListeningTimingTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void questionLimitFromQuestionSettings() {
        ObjectNode question = mapper.createObjectNode();
        question.putObject("settings").put("timeLimitSeconds", 30);
        assertEquals(30, ListeningTiming.questionLimit(question));
    }

    @Test
    void questionLimitMissingOrZero() {
        assertEquals(0, ListeningTiming.questionLimit(mapper.createObjectNode()));
        ObjectNode question = mapper.createObjectNode();
        question.putObject("settings").put("timeLimitSeconds", 0);
        assertEquals(0, ListeningTiming.questionLimit(question));
    }

    @Test
    void toeicListeningUsesQuestionSettings() {
        ObjectNode section = mapper.createObjectNode();
        section.put("sectionType", "LISTENING");
        ObjectNode question = mapper.createObjectNode();
        question.putObject("settings").put("timeLimitSeconds", 15);
        assertEquals(15, ListeningTiming.questionLimit("TOEIC", section, question));
    }

    @Test
    void toeicListeningIgnoresPartPauseFields() {
        ObjectNode section = mapper.createObjectNode();
        section.put("sectionType", "LISTENING");
        ArrayNode parts = section.putArray("parts");
        ObjectNode part = parts.addObject();
        part.put("id", "p1");
        part.put("answerPauseSeconds", 8);
        ObjectNode question = mapper.createObjectNode();
        question.put("partId", "p1");
        question.putObject("settings").put("timeLimitSeconds", 12);
        assertEquals(12, ListeningTiming.questionLimit("TOEIC", section, question));
    }

    @Test
    void questionAudioGatedFromSettingsContent() {
        ObjectNode question = mapper.createObjectNode();
        ObjectNode item = question.putObject("settings").putArray("content").addObject();
        item.put("kind", "audio");
        item.put("mediaId", "m1");
        assertTrue(ListeningTiming.questionAudioGated(mapper.createObjectNode(), question));
    }

    @Test
    void questionAudioGatedFromMaterialBlock() {
        ObjectNode section = mapper.createObjectNode();
        ObjectNode block = section.putArray("materialBlocks").addObject();
        block.put("id", "b1");
        ObjectNode item = block.putArray("items").addObject();
        item.put("kind", "audio");
        item.put("mediaId", "m1");
        ObjectNode question = mapper.createObjectNode();
        question.put("materialBlockId", "b1");
        question.putObject("settings");
        assertTrue(ListeningTiming.questionAudioGated(section, question));
    }

    @Test
    void questionAudioGatedFalseWithoutAudio() {
        ObjectNode question = mapper.createObjectNode();
        question.putObject("settings").put("timeLimitSeconds", 20);
        assertFalse(ListeningTiming.questionAudioGated(mapper.createObjectNode(), question));
    }
}