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
        assertEquals(2, QuestionSlots.count(question, "CUSTOM"));
    }

    @Test
    void customUsesOneSlotForMatchingJudgementAndErrorHunt() throws Exception {
        ObjectNode matching = mapper.createObjectNode();
        matching.put("type", "MATCHING");
        matching.putObject("options").putArray("left")
                .add(mapper.createObjectNode().put("id", "a"))
                .add(mapper.createObjectNode().put("id", "b"))
                .add(mapper.createObjectNode().put("id", "c"));
        assertEquals(1, QuestionSlots.count(matching, "CUSTOM"));
        assertEquals(3, QuestionSlots.count(matching, "IELTS"));

        ObjectNode judgement = mapper.createObjectNode();
        judgement.put("type", "TRUE_FALSE_NOT_GIVEN");
        judgement.putObject("options").putArray("statements")
                .add(mapper.createObjectNode().put("id", "s1"))
                .add(mapper.createObjectNode().put("id", "s2"));
        assertEquals(1, QuestionSlots.count(judgement, "CUSTOM"));
        assertEquals(2, QuestionSlots.count(judgement, "IELTS"));

        ObjectNode errors = mapper.createObjectNode();
        errors.put("type", "TEXT_ERRORS");
        ObjectNode errorMap = errors.putObject("answerKey").putObject("errors");
        errorMap.putObject("a");
        errorMap.putObject("b");
        assertEquals(1, QuestionSlots.count(errors, "CUSTOM"));
        assertEquals(2, QuestionSlots.count(errors, "IELTS"));
    }
}