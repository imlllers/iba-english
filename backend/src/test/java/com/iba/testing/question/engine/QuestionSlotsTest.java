package com.iba.testing.question.engine;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class QuestionSlotsTest {

    private final ObjectMapper mapper = new ObjectMapper();

    @Test
    void inlineCountsBlanksInPromptNotAnswerKeyOnly() throws Exception {
        ObjectNode question = mapper.createObjectNode();
        question.put("type", "GAPPED_TEXT");
        String prompt = """
                {"type":"doc","content":[{"type":"paragraph","content":[
                {"type":"blank","attrs":{"id":"a1"}},
                {"type":"blank","attrs":{"id":"a2"}}
                ]}]}
                """;
        question.set("promptContent", mapper.readTree(prompt));
        question.putObject("answerKey").putObject("blanks").put("a1", "x");
        assertEquals(2, QuestionSlots.count(question, "IELTS"));
    }
}