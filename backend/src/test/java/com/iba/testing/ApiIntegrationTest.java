package com.iba.testing;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.iba.testing.invite.InviteCodeRepository;
import com.iba.testing.notification.NotificationTriggers;
import com.iba.testing.test.ExamTestRepository;
import com.iba.testing.media.MediaAssetRepository;
import com.iba.testing.mail.MailService;
import com.iba.testing.mail.SentMail;
import com.iba.testing.question.Question;
import com.iba.testing.question.QuestionType;
import com.iba.testing.question.engine.QuestionEngines;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class ApiIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>("postgres:16-alpine");

    private static final String MEDIA_DIR = createMediaDir();

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) throws Exception {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("app.media-dir", () -> MEDIA_DIR);
        registry.add("app.admin.email", () -> "admin@test.local");
        registry.add("app.admin.password", () -> "admin-password");
        registry.add("app.admin.login-secret", () -> "test-admin-secret");
        registry.add("app.mail.enabled", () -> "true");
        registry.add("app.mail.host", () -> "smtp.test.local");
        registry.add("app.mail.username", () -> "mailer");
        registry.add("app.mail.password", () -> "smtp-secret");
        registry.add("app.mail.from-email", () -> "noreply@test.local");
        registry.add("spring.autoconfigure.exclude",
                () -> "org.springframework.boot.autoconfigure.session.SessionAutoConfiguration");
    }

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper mapper;

    @Autowired
    private QuestionEngines engines;

    @Autowired
    private InviteCodeRepository inviteCodes;

    @Autowired
    private MediaAssetRepository mediaAssets;

    @Autowired
    private MailService mail;

    @Autowired
    private NotificationTriggers notificationTriggers;

    @Autowired
    private ExamTestRepository examTests;

    private MockHttpSession teacher;
    private MockHttpSession other;
    private MockHttpSession admin;

    @BeforeEach
    void sessions() throws Exception {
        mail.setCaptureOnly(true);
        mail.drainOutbox();
        admin = login("admin@test.local", "admin-password");
        teacher = teacherSession();
        other = teacherSession();
    }

    @Test
    void rolesAreEnforced() throws Exception {
        mvc.perform(get("/api/teacher/tests")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/teacher/tests").session(admin)).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/users").session(teacher)).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/users").session(admin)).andExpect(status().isOk());
    }

    @Test
    void teachersCannotSeeEachOthersTests() throws Exception {
        JsonNode test = createTest(teacher);
        String id = test.path("id").asText();
        mvc.perform(get("/api/teacher/tests/" + id).session(other)).andExpect(status().isNotFound());
        mvc.perform(json(put("/api/teacher/tests/" + id), other,
                "{\"title\":\"x\",\"description\":\"\",\"settings\":{}}")).andExpect(status().isNotFound());
        JsonNode list = read(mvc.perform(get("/api/teacher/tests").session(other)).andExpect(status().isOk()).andReturn());
        assertEquals(0, list.path("total").asInt());
    }

    @Test
    void publishedAttemptIsGradedOnceAndHidesAnswers() throws Exception {
        JsonNode test = createTest(teacher);
        String id = test.path("id").asText();
        String section = test.path("sections").get(0).path("id").asText();
        addQuestion(teacher, id, section, "SINGLE_CHOICE");
        JsonNode detail = addQuestion(teacher, id, section, "SHORT_WRITTEN");
        JsonNode choice = detail.path("sections").get(0).path("questions").get(0);
        JsonNode essay = detail.path("sections").get(0).path("questions").get(1);

        mvc.perform(post("/api/teacher/tests/" + id + "/publish").session(teacher).with(csrf()))
                .andExpect(status().isOk());
        String token = openDefaultAccess(teacher, id);

        String publicBody = mvc.perform(get("/api/public/tests/" + token)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertFalse(publicBody.contains("answerKey"));
        assertFalse(publicBody.contains("correctOptionId"));

        JsonNode attempt = read(mvc.perform(json(post("/api/public/tests/" + token + "/attempts"), null, "{\"participantName\":\"Ann\",\"participantEmail\":\"ann@example.com\"}"))
                .andExpect(status().isOk()).andReturn());
        String attemptToken = attempt.path("attemptToken").asText();
        String correct = choice.path("answerKey").path("correctOptionId").asText();
        mvc.perform(json(put("/api/public/attempts/" + attemptToken + "/answers/" + choice.path("id").asText()), null,
                "{\"optionId\":\"" + correct + "\"}")).andExpect(status().isOk());
        mvc.perform(json(put("/api/public/attempts/" + attemptToken + "/answers/" + essay.path("id").asText()), null,
                "{\"text\":\"Public transport should be free because it reduces traffic.\"}")).andExpect(status().isOk());

        JsonNode first = read(mvc.perform(post("/api/public/attempts/" + attemptToken + "/submit").with(csrf()))
                .andExpect(status().isOk()).andReturn());
        assertEquals("NEEDS_REVIEW", first.path("status").asText());
        assertTrue(first.path("scoreVisible").asBoolean());
        JsonNode second = read(mvc.perform(post("/api/public/attempts/" + attemptToken + "/submit").with(csrf()))
                .andExpect(status().isOk()).andReturn());
        assertEquals("NEEDS_REVIEW", second.path("status").asText());
        mvc.perform(json(put("/api/public/attempts/" + attemptToken + "/answers/" + choice.path("id").asText()), null, "{}"))
                .andExpect(status().isConflict());

        JsonNode results = read(mvc.perform(get("/api/teacher/results").session(teacher)).andExpect(status().isOk()).andReturn());
        String attemptId = results.path("items").get(0).path("id").asText();
        mvc.perform(get("/api/teacher/attempts/" + attemptId).session(other)).andExpect(status().isNotFound());
        ObjectNode review = mapper.createObjectNode().put("awardedScore", 5).put("feedback", "Good");
        review.putObject("criterionScores").put("content", 3).put("language", 2);
        JsonNode reviewed = read(mvc.perform(json(put("/api/teacher/attempts/" + attemptId + "/answers/" + essay.path("id").asText() + "/review"),
                teacher, review.toString())).andExpect(status().isOk()).andReturn());
        assertEquals("REVIEWED", reviewed.path("status").asText());
        assertEquals(6.0, reviewed.path("score").asDouble());

        JsonNode result = read(mvc.perform(get("/api/public/attempts/" + attemptToken + "/result")).andExpect(status().isOk()).andReturn());
        assertTrue(result.path("scoreVisible").asBoolean());
    }

    @Test
    void customSectionAudioQuestionClosesPriorOnToefl() throws Exception {
        JsonNode test = createTest(teacher);
        String id = test.path("id").asText();
        String sectionId = test.path("sections").get(0).path("id").asText();
        JsonNode meta = read(mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andExpect(status().isOk()).andReturn());
        ObjectNode settings = (ObjectNode) meta.path("settings").deepCopy();
        settings.put("examType", "TOEFL");
        ObjectNode update = mapper.createObjectNode();
        update.put("title", meta.path("title").asText());
        update.put("description", meta.path("description").asText());
        update.set("settings", settings);
        mvc.perform(json(put("/api/teacher/tests/" + id), teacher, update.toString())).andExpect(status().isOk());

        String audioId = read(mvc.perform(multipart("/api/teacher/media")
                .file(new MockMultipartFile("file", "clip.mp3", "audio/mpeg", mp3Bytes()))
                .session(teacher).with(csrf())).andExpect(status().isOk()).andReturn()).path("id").asText();
        addQuestion(teacher, id, sectionId, "SINGLE_CHOICE");
        JsonNode filled = addQuestion(teacher, id, sectionId, "SINGLE_CHOICE");
        JsonNode questions = filled.path("sections").get(0).path("questions");
        assertEquals("CUSTOM", filled.path("sections").get(0).path("sectionType").asText());
        for (JsonNode question : questions) {
            ObjectNode body = mapper.createObjectNode().put("type", "SINGLE_CHOICE").put("required", true);
            body.set("promptContent", question.path("promptContent"));
            body.set("options", question.path("options"));
            body.set("answerKey", question.path("answerKey"));
            body.set("scoringConfig", question.path("scoringConfig"));
            ObjectNode qSettings = (ObjectNode) question.path("settings").deepCopy();
            qSettings.put("timeLimitSeconds", 20);
            ObjectNode audioItem = qSettings.putArray("content").addObject();
            audioItem.put("id", "q-audio-" + question.path("id").asText());
            audioItem.put("kind", "audio");
            audioItem.put("mediaId", audioId);
            body.set("settings", qSettings);
            mvc.perform(json(put("/api/teacher/tests/" + id + "/questions/" + question.path("id").asText()), teacher, body.toString()))
                    .andExpect(status().isOk());
        }

        mvc.perform(post("/api/teacher/tests/" + id + "/publish").session(teacher).with(csrf())).andExpect(status().isOk());
        String token = openDefaultAccess(teacher, id);
        JsonNode attempt = read(mvc.perform(json(post("/api/public/tests/" + token + "/attempts"), null,
                "{\"participantName\":\"Ann\",\"participantEmail\":\"ann@example.com\"}"))
                .andExpect(status().isOk()).andReturn());
        String attemptToken = attempt.path("attemptToken").asText();
        String firstId = questions.get(0).path("id").asText();
        String secondId = questions.get(1).path("id").asText();
        mvc.perform(post("/api/public/attempts/" + attemptToken + "/questions/" + firstId + "/start").with(csrf()))
                .andExpect(status().isOk());
        mvc.perform(post("/api/public/attempts/" + attemptToken + "/questions/" + secondId + "/start").with(csrf()))
                .andExpect(status().isOk());
        JsonNode closed = read(mvc.perform(json(put("/api/public/attempts/" + attemptToken + "/answers/" + firstId), null,
                "{\"optionId\":\"" + questions.get(0).path("answerKey").path("correctOptionId").asText() + "\"}"))
                .andExpect(status().isConflict()).andReturn());
        assertEquals("QUESTION_CLOSED", closed.path("code").asText());
    }

    @Test
    void publicationRejectsIncompleteQuestionsButDraftSaves() throws Exception {
        JsonNode test = createTest(teacher);
        String id = test.path("id").asText();
        JsonNode detail = addQuestion(teacher, id, test.path("sections").get(0).path("id").asText(), "SINGLE_CHOICE");
        ObjectNode question = (ObjectNode) detail.path("sections").get(0).path("questions").get(0).deepCopy();
        question.putObject("answerKey");
        mvc.perform(json(put("/api/teacher/tests/" + id + "/questions/" + question.path("id").asText()), teacher, question.toString()))
                .andExpect(status().isOk());
        JsonNode error = read(mvc.perform(post("/api/teacher/tests/" + id + "/publish").session(teacher).with(csrf()))
                .andExpect(status().isBadRequest()).andReturn());
        assertTrue(error.path("message").asText().contains("Отметьте верный вариант"));
    }

    @Test
    void addsUpToFortyQuestionsOfOneType() throws Exception {
        JsonNode test = createTest(teacher);
        String id = test.path("id").asText();
        String section = test.path("sections").get(0).path("id").asText();
        String path = "/api/teacher/tests/" + id + "/sections/" + section + "/questions";
        JsonNode detail = read(mvc.perform(json(post(path), teacher, "{\"type\":\"SINGLE_CHOICE\",\"count\":40}"))
                .andExpect(status().isOk()).andReturn());
        assertEquals(40, detail.path("sections").get(0).path("questions").size());
        mvc.perform(json(post(path), teacher, "{\"type\":\"SINGLE_CHOICE\",\"count\":41}")).andExpect(status().isBadRequest());
    }

    @Test
    void unknownQuestionTypeIsRejected() throws Exception {
        JsonNode test = createTest(teacher);
        mvc.perform(json(post("/api/teacher/tests/" + test.path("id").asText() + "/sections/"
                        + test.path("sections").get(0).path("id").asText() + "/questions"), teacher, "{\"type\":\"DRAGON\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void sectionAndPartSecondsClearOnZeroAndNull() throws Exception {
        JsonNode test = createTest(teacher);
        String id = test.path("id").asText();
        JsonNode section = test.path("sections").get(0);
        String sectionId = section.path("id").asText();

        ObjectNode sectionBody = mapper.createObjectNode()
                .put("title", section.path("title").asText())
                .put("instructions", "")
                .put("sectionType", section.path("sectionType").asText("CUSTOM"))
                .put("timeLimitMinutes", 0)
                .put("timeLimitSeconds", 390);
        JsonNode withSeconds = read(mvc.perform(json(put("/api/teacher/tests/" + id + "/sections/" + sectionId), teacher, sectionBody.toString()))
                .andExpect(status().isOk()).andReturn());
        assertEquals(390, withSeconds.path("sections").get(0).path("timeLimitSeconds").asInt());

        sectionBody.put("timeLimitSeconds", 0);
        JsonNode cleared = read(mvc.perform(json(put("/api/teacher/tests/" + id + "/sections/" + sectionId), teacher, sectionBody.toString()))
                .andExpect(status().isOk()).andReturn());
        assertTrue(cleared.path("sections").get(0).path("timeLimitSeconds").isNull());
        assertTrue(cleared.path("sections").get(0).path("timeLimitMinutes").isNull());

        sectionBody.put("timeLimitSeconds", 390);
        mvc.perform(json(put("/api/teacher/tests/" + id + "/sections/" + sectionId), teacher, sectionBody.toString()))
                .andExpect(status().isOk());
        sectionBody.putNull("timeLimitSeconds");
        sectionBody.put("timeLimitMinutes", 0);
        JsonNode clearedByNull = read(mvc.perform(json(put("/api/teacher/tests/" + id + "/sections/" + sectionId), teacher, sectionBody.toString()))
                .andExpect(status().isOk()).andReturn());
        assertTrue(clearedByNull.path("sections").get(0).path("timeLimitSeconds").isNull());
        assertTrue(clearedByNull.path("sections").get(0).path("timeLimitMinutes").isNull());

        JsonNode withPart = read(mvc.perform(json(post("/api/teacher/tests/" + id + "/sections/" + sectionId + "/parts"), teacher, "{}"))
                .andExpect(status().isOk()).andReturn());
        JsonNode part = withPart.path("sections").get(0).path("parts").get(0);
        String partId = part.path("id").asText();
        ObjectNode partBody = mapper.createObjectNode()
                .put("title", part.path("title").asText("Part 1"))
                .put("instructions", "")
                .put("timeLimitMinutes", 0)
                .put("timeLimitSeconds", 390);
        JsonNode partTimed = read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId + "/parts/" + partId), teacher, partBody.toString()))
                .andExpect(status().isOk()).andReturn());
        assertEquals(390, partTimed.path("sections").get(0).path("parts").get(0).path("timeLimitSeconds").asInt());

        partBody.put("timeLimitSeconds", 0);
        JsonNode partCleared = read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId + "/parts/" + partId), teacher, partBody.toString()))
                .andExpect(status().isOk()).andReturn());
        assertTrue(partCleared.path("sections").get(0).path("parts").get(0).path("timeLimitSeconds").isNull());
        assertTrue(partCleared.path("sections").get(0).path("parts").get(0).path("timeLimitMinutes").isNull());
    }

    @Test
    void templateAndDuplicateKeepSectionAndPartSeconds() throws Exception {
        ObjectNode templateBody = mapper.createObjectNode();
        templateBody.put("title", "Seconds template");
        ObjectNode settings = templateBody.putObject("defaultSettings");
        settings.put("examType", "TOEFL");
        ObjectNode section = templateBody.putArray("sections").addObject();
        section.put("title", "Listening");
        section.put("sectionType", "LISTENING");
        section.put("instructions", "");
        section.put("timeLimitSeconds", 390);
        ObjectNode part = section.putArray("parts").addObject();
        part.put("title", "Part 1");
        part.put("timeLimitSeconds", 390);
        JsonNode template = read(mvc.perform(json(post("/api/teacher/templates"), teacher, templateBody.toString()))
                .andExpect(status().isOk()).andReturn());

        ObjectNode createBody = mapper.createObjectNode()
                .put("title", "From template")
                .put("description", "")
                .put("templateId", template.path("id").asText());
        JsonNode created = read(mvc.perform(json(post("/api/teacher/tests"), teacher, createBody.toString()))
                .andExpect(status().isOk()).andReturn());
        JsonNode createdSection = created.path("sections").get(0);
        assertEquals(390, createdSection.path("timeLimitSeconds").asInt());
        assertEquals(390, createdSection.path("parts").get(0).path("timeLimitSeconds").asInt());

        JsonNode copy = read(mvc.perform(json(post("/api/teacher/tests/" + created.path("id").asText() + "/duplicate"), teacher, "{}"))
                .andExpect(status().isOk()).andReturn());
        JsonNode copySection = copy.path("sections").get(0);
        assertEquals(390, copySection.path("timeLimitSeconds").asInt());
        assertEquals(390, copySection.path("parts").get(0).path("timeLimitSeconds").asInt());
    }

    @Test
    void timeOnlyUpdateKeepsSectionAndPartNavSettings() throws Exception {
        JsonNode test = createTest(teacher);
        String id = test.path("id").asText();
        JsonNode section = test.path("sections").get(0);
        String sectionId = section.path("id").asText();

        ObjectNode navBody = mapper.createObjectNode()
                .put("title", section.path("title").asText())
                .put("instructions", "")
                .put("sectionType", section.path("sectionType").asText("CUSTOM"))
                .put("allowBackToQuestions", false)
                .put("allowBackToPart", false);
        read(mvc.perform(json(put("/api/teacher/tests/" + id + "/sections/" + sectionId), teacher, navBody.toString()))
                .andExpect(status().isOk()).andReturn());

        JsonNode withPart = read(mvc.perform(json(post("/api/teacher/tests/" + id + "/sections/" + sectionId + "/parts"), teacher, "{}"))
                .andExpect(status().isOk()).andReturn());
        String partId = withPart.path("sections").get(0).path("parts").get(0).path("id").asText();

        ObjectNode partNav = mapper.createObjectNode()
                .put("title", "Part 1")
                .put("instructions", "")
                .put("oneQuestionPerPage", true);
        read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId + "/parts/" + partId), teacher, partNav.toString()))
                .andExpect(status().isOk()).andReturn());

        ObjectNode timeOnlySection = mapper.createObjectNode()
                .put("title", section.path("title").asText())
                .put("instructions", "")
                .put("sectionType", section.path("sectionType").asText("CUSTOM"))
                .put("timeLimitMinutes", 0)
                .put("timeLimitSeconds", 390);
        JsonNode afterSectionTime = read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId), teacher, timeOnlySection.toString()))
                .andExpect(status().isOk()).andReturn());
        assertEquals(390, afterSectionTime.path("sections").get(0).path("timeLimitSeconds").asInt());
        assertFalse(afterSectionTime.path("sections").get(0).path("allowBackToQuestions").asBoolean(true));
        assertFalse(afterSectionTime.path("sections").get(0).path("allowBackToPart").asBoolean(true));

        ObjectNode timeOnlyPart = mapper.createObjectNode()
                .put("title", "Part 1")
                .put("instructions", "")
                .put("timeLimitMinutes", 0)
                .put("timeLimitSeconds", 180);
        JsonNode afterPartTime = read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId + "/parts/" + partId), teacher, timeOnlyPart.toString()))
                .andExpect(status().isOk()).andReturn());
        assertEquals(180, afterPartTime.path("sections").get(0).path("parts").get(0).path("timeLimitSeconds").asInt());
        assertTrue(afterPartTime.path("sections").get(0).path("parts").get(0).path("oneQuestionPerPage").asBoolean(false));

        navBody.put("allowBackToQuestions", true);
        JsonNode sectionNavChanged = read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId), teacher, navBody.toString()))
                .andExpect(status().isOk()).andReturn());
        assertTrue(sectionNavChanged.path("sections").get(0).path("allowBackToQuestions").asBoolean(false));

        partNav.put("oneQuestionPerPage", false);
        JsonNode partNavChanged = read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId + "/parts/" + partId), teacher, partNav.toString()))
                .andExpect(status().isOk()).andReturn());
        assertFalse(partNavChanged.path("sections").get(0).path("parts").get(0).path("oneQuestionPerPage").asBoolean(true));
    }

    @Test
    void partialUpdatePreservesTimeUntilZeroSent() throws Exception {
        JsonNode test = createTest(teacher);
        String id = test.path("id").asText();
        JsonNode section = test.path("sections").get(0);
        String sectionId = section.path("id").asText();

        ObjectNode timedSection = mapper.createObjectNode()
                .put("title", section.path("title").asText())
                .put("instructions", "")
                .put("sectionType", section.path("sectionType").asText("CUSTOM"))
                .put("timeLimitMinutes", 0)
                .put("timeLimitSeconds", 390);
        read(mvc.perform(json(put("/api/teacher/tests/" + id + "/sections/" + sectionId), teacher, timedSection.toString()))
                .andExpect(status().isOk()).andReturn());

        JsonNode withPart = read(mvc.perform(json(post("/api/teacher/tests/" + id + "/sections/" + sectionId + "/parts"), teacher, "{}"))
                .andExpect(status().isOk()).andReturn());
        String partId = withPart.path("sections").get(0).path("parts").get(0).path("id").asText();

        ObjectNode timedPart = mapper.createObjectNode()
                .put("title", "Part 1")
                .put("instructions", "")
                .put("timeLimitMinutes", 0)
                .put("timeLimitSeconds", 180);
        read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId + "/parts/" + partId), teacher, timedPart.toString()))
                .andExpect(status().isOk()).andReturn());

        ObjectNode navOnlySection = mapper.createObjectNode()
                .put("title", section.path("title").asText())
                .put("instructions", "")
                .put("sectionType", section.path("sectionType").asText("CUSTOM"))
                .put("allowBackToQuestions", false);
        JsonNode afterNav = read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId), teacher, navOnlySection.toString()))
                .andExpect(status().isOk()).andReturn());
        assertEquals(390, afterNav.path("sections").get(0).path("timeLimitSeconds").asInt());

        ObjectNode navOnlyPart = mapper.createObjectNode()
                .put("title", "Part 1")
                .put("instructions", "")
                .put("oneQuestionPerPage", true);
        JsonNode afterPartNav = read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId + "/parts/" + partId), teacher, navOnlyPart.toString()))
                .andExpect(status().isOk()).andReturn());
        assertEquals(180, afterPartNav.path("sections").get(0).path("parts").get(0).path("timeLimitSeconds").asInt());

        timedSection.put("timeLimitSeconds", 0);
        JsonNode clearedSection = read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId), teacher, timedSection.toString()))
                .andExpect(status().isOk()).andReturn());
        assertTrue(clearedSection.path("sections").get(0).path("timeLimitSeconds").isNull());

        timedPart.put("timeLimitSeconds", 0);
        JsonNode clearedPart = read(mvc.perform(json(
                        put("/api/teacher/tests/" + id + "/sections/" + sectionId + "/parts/" + partId), teacher, timedPart.toString()))
                .andExpect(status().isOk()).andReturn());
        assertTrue(clearedPart.path("sections").get(0).path("parts").get(0).path("timeLimitSeconds").isNull());
    }

    @Test
    void nestedMediaFolderCanBeDeleted() throws Exception {
        JsonNode outer = read(mvc.perform(json(post("/api/teacher/media/folders"), teacher, "{\"name\":\"outer\"}"))
                .andExpect(status().isOk()).andReturn());
        String outerId = outer.path("id").asText();
        JsonNode inner = read(mvc.perform(json(post("/api/teacher/media/folders"), teacher,
                        "{\"name\":\"inner\",\"parentId\":\"" + outerId + "\"}"))
                .andExpect(status().isOk()).andReturn());
        String innerId = inner.path("id").asText();

        mvc.perform(delete("/api/teacher/media/folders/" + outerId).session(teacher).with(csrf())).andExpect(status().isNoContent());

        JsonNode rootList = read(mvc.perform(get("/api/teacher/media").session(teacher)).andExpect(status().isOk()).andReturn());
        boolean innerStillThere = false;
        boolean outerStillThere = false;
        for (JsonNode node : rootList.path("folders")) {
            if (innerId.equals(node.path("id").asText())) {
                innerStillThere = true;
            }
            if (outerId.equals(node.path("id").asText())) {
                outerStillThere = true;
            }
        }
        assertFalse(innerStillThere);
        assertFalse(outerStillThere);
    }

    @Test
    void fakeFilesAreRejected() throws Exception {
        MockMultipartFile image = new MockMultipartFile("file", "photo.png", "image/png", "hello".getBytes());
        mvc.perform(multipart("/api/teacher/media").file(image).session(teacher).with(csrf())).andExpect(status().isBadRequest());
        MockMultipartFile script = new MockMultipartFile("file", "run.sh", "text/x-sh", "#!/bin/sh".getBytes());
        mvc.perform(multipart("/api/teacher/media").file(script).session(teacher).with(csrf())).andExpect(status().isBadRequest());
    }

    @Test
    void calendarAccessWindow() throws Exception {
        String id = publishedTest(teacher);
        String tokenA = currentPublicToken(teacher, id);
        mvc.perform(get("/api/public/tests/" + tokenA)).andExpect(status().isOk());

        OffsetDateTime now = OffsetDateTime.now();
        JsonNode scheduled = scheduleAccess(teacher, id, now.plusHours(1), now.plusHours(3));
        String tokenB = scheduled.path("publicToken").asText();
        assertNotEquals(tokenA, tokenB);
        assertEquals(id, scheduled.path("testId").asText());
        mvc.perform(get("/api/public/tests/" + tokenA)).andExpect(status().isOk());

        JsonNode early = read(mvc.perform(get("/api/public/tests/" + tokenB)).andExpect(status().isForbidden()).andReturn());
        assertEquals("NOT_OPEN", early.path("code").asText());
        assertEquals(
                now.plusHours(1).toInstant(),
                OffsetDateTime.parse(early.path("fields").path("availableFrom").asText()).toInstant());

        String accessIdA = read(mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andReturn())
                .path("currentAccess").path("id").asText();
        ObjectNode update = mapper.createObjectNode()
                .put("availableFrom", now.minusMinutes(5).toString())
                .put("availableUntil", now.plusHours(2).toString());
        mvc.perform(json(put("/api/teacher/calendar/" + accessIdA), teacher, update.toString())).andExpect(status().isOk());
        mvc.perform(get("/api/public/tests/" + tokenA)).andExpect(status().isOk());

        update.put("availableFrom", now.minusHours(3).toString()).put("availableUntil", now.minusMinutes(1).toString());
        mvc.perform(json(put("/api/teacher/calendar/" + accessIdA), teacher, update.toString())).andExpect(status().isOk());
        JsonNode ended = read(mvc.perform(json(put("/api/teacher/calendar/" + accessIdA), teacher, update.toString()))
                .andExpect(status().isConflict()).andReturn());
        assertEquals("ACCESS_ENDED", ended.path("code").asText());
        JsonNode closed = read(mvc.perform(get("/api/public/tests/" + tokenA)).andExpect(status().isForbidden()).andReturn());
        assertEquals("CLOSED", closed.path("code").asText());
        assertEquals("NOT_OPEN", read(mvc.perform(get("/api/public/tests/" + tokenB)).andExpect(status().isForbidden()).andReturn()).path("code").asText());

        mvc.perform(delete("/api/teacher/calendar/" + accessIdA).session(teacher).with(csrf())).andExpect(status().isOk());
        JsonNode cleared = read(mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andReturn());
        assertEquals("SCHEDULED", cleared.path("accessStatus").asText());
        mvc.perform(get("/api/public/tests/" + tokenA)).andExpect(status().isNotFound());
        assertEquals("NOT_OPEN", read(mvc.perform(get("/api/public/tests/" + tokenB)).andExpect(status().isForbidden()).andReturn()).path("code").asText());
    }

    @Test
    void calendarForeignTeacherAndInvalidRange() throws Exception {
        String id = publishedTest(teacher);
        OffsetDateTime now = OffsetDateTime.now();
        ObjectNode invalid = mapper.createObjectNode()
                .put("testId", id)
                .put("availableFrom", now.plusHours(2).toString())
                .put("availableUntil", now.plusHours(1).toString());
        mvc.perform(json(post("/api/teacher/calendar"), teacher, invalid.toString())).andExpect(status().isBadRequest());

        JsonNode created = scheduleAccess(teacher, id, now.plusHours(1), now.plusHours(3));
        String accessId = created.path("id").asText();
        ObjectNode body = mapper.createObjectNode()
                .put("availableFrom", now.plusHours(1).toString())
                .put("availableUntil", now.plusHours(4).toString());
        mvc.perform(json(put("/api/teacher/calendar/" + accessId), other, body.toString())).andExpect(status().isNotFound());
        mvc.perform(delete("/api/teacher/calendar/" + accessId).session(other).with(csrf())).andExpect(status().isNotFound());

        String rangeFrom = now.toLocalDate().atStartOfDay().atOffset(now.getOffset()).toString();
        String rangeTo = now.toLocalDate().plusDays(7).atStartOfDay().atOffset(now.getOffset()).toString();
        JsonNode teacherEvents = read(mvc.perform(get("/api/teacher/calendar")
                .param("from", rangeFrom).param("to", rangeTo).session(teacher)).andExpect(status().isOk()).andReturn());
        assertTrue(calendarHasTest(teacherEvents, id));
        JsonNode otherEvents = read(mvc.perform(get("/api/teacher/calendar")
                .param("from", rangeFrom).param("to", rangeTo).session(other)).andExpect(status().isOk()).andReturn());
        assertFalse(calendarHasTest(otherEvents, id));
    }

    @Test
    void calendarEventsIncludeLateNightOffsetWindow() throws Exception {
        String id = publishedTest(teacher);
        OffsetDateTime zone = OffsetDateTime.now();
        OffsetDateTime from = zone.toLocalDate().plusDays(2).atTime(0, 0).atOffset(zone.getOffset());
        OffsetDateTime until = from.plusHours(3);
        scheduleAccess(teacher, id, from, until);

        String rangeFrom = from.minusHours(1).toString();
        String rangeTo = until.plusHours(1).toString();
        JsonNode listed = read(mvc.perform(get("/api/teacher/calendar")
                .param("from", rangeFrom).param("to", rangeTo).session(teacher)).andExpect(status().isOk()).andReturn());
        assertTrue(calendarHasTest(listed, id));

        JsonNode outside = read(mvc.perform(get("/api/teacher/calendar")
                .param("from", until.plusHours(2).toString())
                .param("to", until.plusDays(1).toString())
                .session(teacher)).andExpect(status().isOk()).andReturn());
        assertFalse(calendarHasTest(outside, id));
    }

    @Test
    void calendarDatesDoNotPublishDraftSettings() throws Exception {
        String id = publishedTest(teacher);
        String token = currentPublicToken(teacher, id);
        JsonNode publicBefore = read(mvc.perform(get("/api/public/tests/" + token)).andExpect(status().isOk()).andReturn());
        assertFalse(publicBefore.path("settings").path("autoAdvanceOnQuestionTimeout").asBoolean());
        JsonNode afterCalendarOnly = read(mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andReturn());
        assertFalse(afterCalendarOnly.path("hasUnpublishedChanges").asBoolean());

        JsonNode detail = read(mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andReturn());
        ObjectNode settings = detail.path("settings").deepCopy();
        settings.put("autoAdvanceOnQuestionTimeout", true);
        ObjectNode update = mapper.createObjectNode();
        update.put("title", detail.path("title").asText());
        update.put("description", detail.path("description").asText());
        update.set("settings", settings);
        mvc.perform(json(put("/api/teacher/tests/" + id), teacher, update.toString())).andExpect(status().isOk());
        assertTrue(read(mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andReturn()).path("hasUnpublishedChanges").asBoolean());

        JsonNode publicAfter = read(mvc.perform(get("/api/public/tests/" + token)).andExpect(status().isOk()).andReturn());
        assertFalse(publicAfter.path("settings").path("autoAdvanceOnQuestionTimeout").asBoolean());
        assertTrue(publicAfter.path("settings").has("availableFrom"));
        assertTrue(publicAfter.path("settings").has("availableUntil"));
    }

    @Test
    void testOpenedNotificationDedupedByScheduler() throws Exception {
        String id = publishedTest(teacher);
        OffsetDateTime now = OffsetDateTime.now();
        OffsetDateTime from = now.minusHours(1);
        OffsetDateTime until = now.plusHours(4);
        UUID accessId = UUID.fromString(read(mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andReturn())
                .path("currentAccess").path("id").asText());

        var test = examTests.findById(UUID.fromString(id)).orElseThrow();
        notificationTriggers.tryNotifyTestOpened(test, accessId, from, until, false);
        notificationTriggers.tryNotifyTestOpened(test, accessId, from, until, false);
        assertEquals(1, countNotifications(teacher, "TEST_OPENED"));
    }

    @Test
    void testOpenedNotificationReservedWhenSavingOpenWindow() throws Exception {
        JsonNode test = createTest(teacher);
        String id = test.path("id").asText();
        addQuestion(teacher, id, test.path("sections").get(0).path("id").asText(), "SINGLE_CHOICE");
        mvc.perform(post("/api/teacher/tests/" + id + "/publish").session(teacher).with(csrf())).andExpect(status().isOk());
        OffsetDateTime now = OffsetDateTime.now();
        scheduleAccess(teacher, id, now.minusHours(1), now.plusHours(4));
        assertEquals(0, countNotifications(teacher, "TEST_OPENED"));
        notificationTriggers.checkTestDates();
        assertEquals(0, countNotifications(teacher, "TEST_OPENED"));
    }

    @Test
    void testOpenedNotificationAfterShortWindowCloses() throws Exception {
        JsonNode test = createTest(teacher);
        String id = test.path("id").asText();
        addQuestion(teacher, id, test.path("sections").get(0).path("id").asText(), "SINGLE_CHOICE");
        mvc.perform(post("/api/teacher/tests/" + id + "/publish").session(teacher).with(csrf())).andExpect(status().isOk());
        OffsetDateTime now = OffsetDateTime.now();
        scheduleAccess(teacher, id, now.minusMinutes(3), now.minusMinutes(1));
        assertEquals(0, countNotifications(teacher, "TEST_OPENED"));
        notificationTriggers.checkTestDates();
        assertEquals(1, countNotifications(teacher, "TEST_OPENED"));
        notificationTriggers.checkTestDates();
        assertEquals(1, countNotifications(teacher, "TEST_OPENED"));
    }

    @Test
    void attemptAutoSubmitsWhenAccessCloses() throws Exception {
        String id = publishedTest(teacher);
        JsonNode detail = read(mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andReturn());
        String token = detail.path("currentAccess").path("publicToken").asText();
        String accessId = detail.path("currentAccess").path("id").asText();
        JsonNode choice = detail.path("sections").get(0).path("questions").get(0);

        JsonNode attempt = read(mvc.perform(json(post("/api/public/tests/" + token + "/attempts"), null,
                "{\"participantName\":\"Ann\",\"participantEmail\":\"ann@example.com\"}")).andExpect(status().isOk()).andReturn());
        String attemptToken = attempt.path("attemptToken").asText();
        String correct = choice.path("answerKey").path("correctOptionId").asText();
        mvc.perform(json(put("/api/public/attempts/" + attemptToken + "/answers/" + choice.path("id").asText()), null,
                "{\"optionId\":\"" + correct + "\"}")).andExpect(status().isOk());

        OffsetDateTime now = OffsetDateTime.now();
        ObjectNode closed = mapper.createObjectNode()
                .put("availableFrom", now.minusHours(2).toString())
                .put("availableUntil", now.minusMinutes(1).toString());
        mvc.perform(json(put("/api/teacher/calendar/" + accessId), teacher, closed.toString())).andExpect(status().isOk());

        JsonNode resumed = read(mvc.perform(get("/api/public/attempts/" + attemptToken)).andExpect(status().isConflict()).andReturn());
        assertEquals("ACCESS_CLOSED", resumed.path("code").asText());

        JsonNode result = read(mvc.perform(get("/api/public/attempts/" + attemptToken + "/result")).andExpect(status().isOk()).andReturn());
        assertEquals("AUTO_GRADED", result.path("status").asText());

        JsonNode blocked = read(mvc.perform(json(post("/api/public/tests/" + token + "/attempts"), null,
                "{\"participantName\":\"Bob\",\"participantEmail\":\"bob@example.com\"}")).andExpect(status().isForbidden()).andReturn());
        assertEquals("CLOSED", blocked.path("code").asText());
    }

    @Test
    void linkRotationRevokeAndDelete() throws Exception {
        String id = publishedTest(teacher);
        String first = currentPublicToken(teacher, id);
        String second = read(mvc.perform(post("/api/teacher/tests/" + id + "/link/rotate").session(teacher).with(csrf()))
                .andExpect(status().isOk()).andReturn()).path("currentAccess").path("publicToken").asText();
        assertNotEquals(first, second);
        mvc.perform(get("/api/public/tests/" + first)).andExpect(status().isNotFound());
        mvc.perform(get("/api/public/tests/" + second)).andExpect(status().isOk());
        mvc.perform(post("/api/teacher/tests/" + id + "/link/rotate").session(other).with(csrf())).andExpect(status().isNotFound());

        JsonNode revoked = read(mvc.perform(post("/api/teacher/tests/" + id + "/link/revoke").session(teacher).with(csrf()))
                .andExpect(status().isOk()).andReturn());
        assertEquals("PUBLISHED", revoked.path("status").asText());
        assertEquals("CLOSED", revoked.path("accessStatus").asText());
        mvc.perform(get("/api/public/tests/" + second)).andExpect(status().isNotFound());
        mvc.perform(post("/api/teacher/tests/" + id + "/link/rotate").session(teacher).with(csrf())).andExpect(status().isConflict());
        OffsetDateTime now = OffsetDateTime.now();
        scheduleAccess(teacher, id, now.minusMinutes(5), now.plusHours(2));
        assertEquals("OPEN", read(mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andReturn()).path("accessStatus").asText());

        mvc.perform(delete("/api/teacher/tests/" + id).session(teacher).with(csrf())).andExpect(status().isOk());
        mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andExpect(status().isNotFound());
    }

    @Test
    void attemptResumesUntilSubmitted() throws Exception {
        String id = publishedTest(teacher);
        JsonNode detail = read(mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andReturn());
        String token = detail.path("currentAccess").path("publicToken").asText();
        String section = detail.path("sections").get(0).path("id").asText();
        String attemptToken = read(mvc.perform(json(post("/api/public/tests/" + token + "/attempts"), null, "{\"participantName\":\"Ann\",\"participantEmail\":\"ann@example.com\"}"))
                .andExpect(status().isOk()).andReturn()).path("attemptToken").asText();
        mvc.perform(post("/api/public/attempts/" + attemptToken + "/sections/" + section + "/start").with(csrf())).andExpect(status().isOk());
        String resumed = mvc.perform(get("/api/public/attempts/" + attemptToken)).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertFalse(resumed.contains("answerKey"));
        mvc.perform(get("/api/public/attempts/not-a-token")).andExpect(status().isNotFound());
        mvc.perform(post("/api/public/attempts/" + attemptToken + "/submit").with(csrf())).andExpect(status().isOk());
        mvc.perform(get("/api/public/attempts/" + attemptToken)).andExpect(status().isConflict());
    }

    @Test
    void adminSettingsStayWithinServerLimit() throws Exception {
        mvc.perform(json(put("/api/admin/settings"), admin, "{\"maxUploadBytes\":999999999999,\"attemptRetentionDays\":0,\"linkLifetimeHours\":12}"))
                .andExpect(status().isBadRequest());
        mvc.perform(json(put("/api/admin/settings"), admin, "{\"maxUploadBytes\":1048576,\"attemptRetentionDays\":-1,\"linkLifetimeHours\":12}"))
                .andExpect(status().isBadRequest());
        mvc.perform(json(put("/api/admin/settings"), admin, "{\"maxUploadBytes\":1048576,\"attemptRetentionDays\":0,\"linkLifetimeHours\":-1}"))
                .andExpect(status().isBadRequest());
        JsonNode saved = read(mvc.perform(json(put("/api/admin/settings"), admin, "{\"maxUploadBytes\":1048576,\"attemptRetentionDays\":30,\"linkLifetimeHours\":6}"))
                .andExpect(status().isOk()).andReturn());
        assertEquals(1048576, saved.path("maxUploadBytes").asLong());
        assertEquals(12, saved.path("linkLifetimeHours").asInt(), "срок ссылки фиксирован, администратор его не меняет");
        mvc.perform(json(put("/api/admin/settings"), teacher, "{\"maxUploadBytes\":1048576,\"attemptRetentionDays\":30,\"linkLifetimeHours\":12}"))
                .andExpect(status().isForbidden());
        mvc.perform(json(put("/api/admin/settings"), admin, "{\"maxUploadBytes\":20971520,\"attemptRetentionDays\":0,\"linkLifetimeHours\":12}"))
                .andExpect(status().isOk());
    }

    @Test
    void registerWithInviteRequiresEmailVerification() throws Exception {
        JsonNode invite = read(mvc.perform(json(post("/api/admin/invites"), admin, "{\"validDays\":7}"))
                .andExpect(status().isOk()).andReturn());
        String code = invite.path("code").asText();
        assertFalse(code.isBlank());
        assertEquals(1, read(mvc.perform(get("/api/admin/invites").session(admin)).andExpect(status().isOk()).andReturn()).size());

        String email = "r" + UUID.randomUUID().toString().substring(0, 8) + "@test.local";
        ObjectNode body = mapper.createObjectNode()
                .put("inviteCode", code)
                .put("email", email)
                .put("displayName", "Registered Teacher")
                .put("password", "register-password");
        mail.drainOutbox();
        mvc.perform(json(post("/api/auth/register"), null, body.toString())).andExpect(status().isOk());
        assertEquals(0, read(mvc.perform(get("/api/admin/invites").session(admin)).andExpect(status().isOk()).andReturn()).size());
        mvc.perform(json(post("/api/auth/login"), null, "{\"email\":\"" + email + "\",\"password\":\"register-password\"}"))
                .andExpect(status().isForbidden());

        java.util.List<SentMail> sent = mail.drainOutbox();
        assertEquals(1, sent.size());
        String token = tokenFromMail(sent.getFirst(), "/verify-email?token=");
        mvc.perform(json(post("/api/auth/verify-email"), null, "{\"token\":\"" + token + "\"}"))
                .andExpect(status().isOk());
        login(email, "register-password");

        mvc.perform(json(post("/api/auth/register"), null, body.toString())).andExpect(status().isBadRequest());
    }

    @Test
    void registerRejectsInvalidExpiredAndRevokedInvites() throws Exception {
        ObjectNode bad = mapper.createObjectNode()
                .put("inviteCode", "NOPECODE12")
                .put("email", "bad" + UUID.randomUUID().toString().substring(0, 6) + "@test.local")
                .put("displayName", "Nobody")
                .put("password", "register-password");
        mvc.perform(json(post("/api/auth/register"), null, bad.toString())).andExpect(status().isBadRequest());

        JsonNode invite = read(mvc.perform(json(post("/api/admin/invites"), admin, "{\"validDays\":1}"))
                .andExpect(status().isOk()).andReturn());
        String id = invite.path("id").asText();
        String code = invite.path("code").asText();
        mvc.perform(post("/api/admin/invites/" + id + "/revoke").session(admin).with(csrf())).andExpect(status().isOk());
        ObjectNode revoked = mapper.createObjectNode()
                .put("inviteCode", code)
                .put("email", "rev" + UUID.randomUUID().toString().substring(0, 6) + "@test.local")
                .put("displayName", "Revoked")
                .put("password", "register-password");
        mvc.perform(json(post("/api/auth/register"), null, revoked.toString())).andExpect(status().isBadRequest());

        JsonNode expiredInvite = read(mvc.perform(json(post("/api/admin/invites"), admin, "{\"validDays\":1}"))
                .andExpect(status().isOk()).andReturn());
        inviteCodes.findById(UUID.fromString(expiredInvite.path("id").asText())).ifPresent(row -> {
            row.setExpiresAt(java.time.OffsetDateTime.now().minusDays(1));
            inviteCodes.save(row);
        });
        ObjectNode expired = mapper.createObjectNode()
                .put("inviteCode", expiredInvite.path("code").asText())
                .put("email", "exp" + UUID.randomUUID().toString().substring(0, 6) + "@test.local")
                .put("displayName", "Expired")
                .put("password", "register-password");
        mvc.perform(json(post("/api/auth/register"), null, expired.toString())).andExpect(status().isBadRequest());
    }

    @Test
    void profileAndPasswordChanges() throws Exception {
        String email = "p" + UUID.randomUUID().toString().substring(0, 8) + "@test.local";
        ObjectNode body = mapper.createObjectNode().put("email", email).put("displayName", "Teacher")
                .put("password", "teacher-password").put("role", "TEACHER");
        mvc.perform(json(post("/api/admin/users"), admin, body.toString())).andExpect(status().isOk());
        MockHttpSession session = login(email, "teacher-password");

        JsonNode profile = read(mvc.perform(json(put("/api/auth/profile"), session, "{\"displayName\":\"Anna Petrova\"}"))
                .andExpect(status().isOk()).andReturn());
        assertEquals("Anna Petrova", profile.path("displayName").asText());
        mvc.perform(json(post("/api/auth/password"), session, "{\"currentPassword\":\"wrong-password\",\"newPassword\":\"new-password-1\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(json(post("/api/auth/password"), session, "{\"currentPassword\":\"teacher-password\",\"newPassword\":\"new-password-1\"}"))
                .andExpect(status().isOk());
        login(email, "new-password-1");
    }

    @Test
    void forgotPasswordSendsMailAndAllowsReset() throws Exception {
        String email = "f" + UUID.randomUUID().toString().substring(0, 8) + "@test.local";
        ObjectNode user = mapper.createObjectNode().put("email", email).put("displayName", "Forgot")
                .put("password", "old-password-1").put("role", "TEACHER");
        mvc.perform(json(post("/api/admin/users"), admin, user.toString())).andExpect(status().isOk());

        mail.drainOutbox();

        mvc.perform(json(post("/api/auth/forgot-password"), null, "{\"email\":\"" + email + "\"}"))
                .andExpect(status().isOk());
        mvc.perform(json(post("/api/auth/forgot-password"), null, "{\"email\":\"missing@test.local\"}"))
                .andExpect(status().isOk());

        java.util.List<SentMail> sent = mail.drainOutbox();
        assertEquals(1, sent.size());
        assertEquals(email, sent.getFirst().to());
        String token = tokenFromMail(sent.getFirst(), "/reset-password?token=");

        mvc.perform(json(post("/api/auth/reset-password"), null,
                "{\"token\":\"" + token + "\",\"password\":\"new-password-9\"}")).andExpect(status().isOk());
        login(email, "new-password-9");
        mvc.perform(json(post("/api/auth/reset-password"), null,
                "{\"token\":\"" + token + "\",\"password\":\"another-password-9\"}")).andExpect(status().isBadRequest());
    }

    private String tokenFromMail(SentMail sent, String marker) {
        String link = sent.text().lines()
                .filter(line -> line.contains(marker))
                .findFirst()
                .orElseThrow();
        String token = link.substring(link.indexOf("token=") + 6).trim();
        assertFalse(token.isBlank());
        return token;
    }

    private String publishedTest(MockHttpSession session) throws Exception {
        JsonNode test = createTest(session);
        String id = test.path("id").asText();
        addQuestion(session, id, test.path("sections").get(0).path("id").asText(), "SINGLE_CHOICE");
        mvc.perform(post("/api/teacher/tests/" + id + "/publish").session(session).with(csrf())).andExpect(status().isOk());
        openDefaultAccess(session, id);
        return id;
    }

    private String openDefaultAccess(MockHttpSession session, String testId) throws Exception {
        OffsetDateTime now = OffsetDateTime.now();
        return scheduleAccess(session, testId, now.minusMinutes(5), now.plusHours(12)).path("publicToken").asText();
    }

    private JsonNode scheduleAccess(MockHttpSession session, String testId, OffsetDateTime from, OffsetDateTime until) throws Exception {
        ObjectNode body = mapper.createObjectNode()
                .put("testId", testId)
                .put("availableFrom", from.toString())
                .put("availableUntil", until.toString());
        return read(mvc.perform(json(post("/api/teacher/calendar"), session, body.toString())).andExpect(status().isOk()).andReturn());
    }

    private String currentPublicToken(MockHttpSession session, String testId) throws Exception {
        JsonNode listed = read(mvc.perform(get("/api/teacher/tests/" + testId).session(session)).andReturn());
        return listed.path("currentAccess").path("publicToken").asText();
    }

    private MockHttpSession teacherSession() throws Exception {
        String email = "t" + UUID.randomUUID().toString().substring(0, 8) + "@test.local";
        ObjectNode body = mapper.createObjectNode().put("email", email).put("displayName", "Teacher")
                .put("password", "teacher-password").put("role", "TEACHER");
        mvc.perform(json(post("/api/admin/users"), admin, body.toString())).andExpect(status().isOk());
        return login(email, "teacher-password");
    }

    private MockHttpSession login(String email, String password) throws Exception {
        MockHttpSession session = new MockHttpSession();
        ObjectNode body = mapper.createObjectNode().put("email", email).put("password", password).put("adminSecret", "test-admin-secret");
        mvc.perform(json(post("/api/auth/login"), session, body.toString())).andExpect(status().isOk());
        return session;
    }

    @Test
    void shareTestWithColleague() throws Exception {
        JsonNode test = createTest(teacher);
        String testId = test.path("id").asText();
        JsonNode colleagues = read(mvc.perform(get("/api/teacher/colleagues").session(teacher)).andExpect(status().isOk()).andReturn());
        String recipientId = read(mvc.perform(get("/api/auth/me").session(other)).andExpect(status().isOk()).andReturn())
                .path("id").asText();
        for (JsonNode item : colleagues.path("items")) {
            assertFalse(item.has("email"));
        }
        ObjectNode shareBody = mapper.createObjectNode().put("comment", "Для вас");
        shareBody.putArray("recipientIds").add(recipientId);
        mvc.perform(json(post("/api/teacher/tests/" + testId + "/share"), teacher, shareBody.toString()))
                .andExpect(status().isOk());
        JsonNode otherList = read(mvc.perform(get("/api/teacher/tests").session(other)).andExpect(status().isOk()).andReturn());
        assertEquals(0, otherList.path("total").asInt());
        JsonNode notifications = read(mvc.perform(get("/api/teacher/notifications").session(other)).andExpect(status().isOk()).andReturn());
        assertTrue(notifications.path("total").asInt() >= 1);
        String shareId = notifications.path("items").get(0).path("payload").path("shareId").asText();
        mvc.perform(get("/api/teacher/shares/" + shareId + "/preview").session(teacher)).andExpect(status().isNotFound());
        mvc.perform(get("/api/teacher/shares/" + shareId + "/preview").session(other)).andExpect(status().isOk());
        ObjectNode rename = mapper.createObjectNode().put("title", "Изменено отправителем").put("description", "");
        rename.set("settings", test.path("settings"));
        mvc.perform(json(put("/api/teacher/tests/" + testId), teacher, rename.toString())).andExpect(status().isOk());
        JsonNode previewAfterEdit = read(mvc.perform(get("/api/teacher/shares/" + shareId + "/preview").session(other))
                .andExpect(status().isOk()).andReturn());
        assertEquals("Reading check", previewAfterEdit.path("title").asText());
        JsonNode accepted = read(mvc.perform(post("/api/teacher/shares/" + shareId + "/accept").session(other).with(csrf()))
                .andExpect(status().isOk()).andReturn());
        mvc.perform(post("/api/teacher/shares/" + shareId + "/accept").session(other).with(csrf())).andExpect(status().isConflict());
        JsonNode afterAccept = read(mvc.perform(get("/api/teacher/notifications").session(other)).andExpect(status().isOk()).andReturn());
        boolean keptShareNote = false;
        for (JsonNode item : afterAccept.path("items")) {
            if ("TEST_SHARED".equals(item.path("type").asText()) && shareId.equals(item.path("payload").path("shareId").asText())) {
                keptShareNote = true;
                assertEquals("ACCEPTED", item.path("payload").path("status").asText());
            }
        }
        assertTrue(keptShareNote);
        otherList = read(mvc.perform(get("/api/teacher/tests").session(other)).andExpect(status().isOk()).andReturn());
        assertEquals(1, otherList.path("total").asInt());
        assertEquals("Reading check", otherList.path("items").get(0).path("title").asText());
        assertTrue(otherList.path("items").get(0).path("sharedFromName").isTextual());
        JsonNode senderNotes = read(mvc.perform(get("/api/teacher/notifications").session(teacher)).andExpect(status().isOk()).andReturn());
        boolean acceptedNote = false;
        for (JsonNode item : senderNotes.path("items")) {
            if ("TEST_SHARE_ACCEPTED".equals(item.path("type").asText())) {
                acceptedNote = true;
            }
        }
        assertTrue(acceptedNote);
        mvc.perform(delete("/api/teacher/tests/" + testId).session(teacher).with(csrf())).andExpect(status().isOk());
        mvc.perform(get("/api/teacher/tests/" + accepted.path("testId").asText()).session(other)).andExpect(status().isOk());
    }

    @Test
    void shareTestDeclineNotifiesSender() throws Exception {
        JsonNode test = createTest(teacher);
        String testId = test.path("id").asText();
        read(mvc.perform(get("/api/teacher/colleagues").session(teacher)).andExpect(status().isOk()).andReturn());
        String recipientId = read(mvc.perform(get("/api/auth/me").session(other)).andExpect(status().isOk()).andReturn())
                .path("id").asText();
        ObjectNode shareBody = mapper.createObjectNode();
        shareBody.putArray("recipientIds").add(recipientId);
        mvc.perform(json(post("/api/teacher/tests/" + testId + "/share"), teacher, shareBody.toString()))
                .andExpect(status().isOk());
        String shareId = read(mvc.perform(get("/api/teacher/notifications").session(other)).andExpect(status().isOk()).andReturn())
                .path("items").get(0).path("payload").path("shareId").asText();
        mvc.perform(json(post("/api/teacher/tests/" + testId + "/share"), other,
                "{\"recipientIds\":[\"" + recipientId + "\"]}")).andExpect(status().isNotFound());
        mvc.perform(post("/api/teacher/shares/" + shareId + "/decline").session(other).with(csrf())).andExpect(status().isOk());
        mvc.perform(post("/api/teacher/shares/" + shareId + "/decline").session(other).with(csrf())).andExpect(status().isConflict());
        mvc.perform(post("/api/teacher/shares/" + shareId + "/accept").session(other).with(csrf())).andExpect(status().isConflict());
        JsonNode otherList = read(mvc.perform(get("/api/teacher/tests").session(other)).andExpect(status().isOk()).andReturn());
        assertEquals(0, otherList.path("total").asInt());
    }

    @Test
    void shareAcceptTransfersAudioAndImage() throws Exception {
        JsonNode test = createTest(teacher);
        String testId = test.path("id").asText();
        String sectionId = test.path("sections").get(0).path("id").asText();
        String imageId = read(mvc.perform(multipart("/api/teacher/media")
                .file(new MockMultipartFile("file", "photo.png", "image/png", pngBytes()))
                .session(teacher).with(csrf())).andExpect(status().isOk()).andReturn()).path("id").asText();
        String audioId = read(mvc.perform(multipart("/api/teacher/media")
                .file(new MockMultipartFile("file", "clip.mp3", "audio/mpeg", mp3Bytes()))
                .session(teacher).with(csrf())).andExpect(status().isOk()).andReturn()).path("id").asText();
        JsonNode filled = addQuestion(teacher, testId, sectionId, "SINGLE_CHOICE");
        JsonNode question = filled.path("sections").get(0).path("questions").get(0);
        ObjectNode body = mapper.createObjectNode().put("type", "SINGLE_CHOICE").put("required", true);
        body.set("promptContent", question.path("promptContent"));
        body.set("options", question.path("options"));
        body.set("answerKey", question.path("answerKey"));
        body.set("scoringConfig", question.path("scoringConfig"));
        ObjectNode settings = (ObjectNode) question.path("settings").deepCopy();
        settings.put("mediaId", imageId);
        ObjectNode audioItem = settings.putArray("content").addObject();
        audioItem.put("id", "share-audio");
        audioItem.put("kind", "audio");
        audioItem.put("mediaId", audioId);
        body.set("settings", settings);
        mvc.perform(json(put("/api/teacher/tests/" + testId + "/questions/" + question.path("id").asText()), teacher, body.toString()))
                .andExpect(status().isOk());
        String recipientId = read(mvc.perform(get("/api/auth/me").session(other)).andExpect(status().isOk()).andReturn())
                .path("id").asText();
        ObjectNode shareBody = mapper.createObjectNode();
        shareBody.putArray("recipientIds").add(recipientId);
        mvc.perform(json(post("/api/teacher/tests/" + testId + "/share"), teacher, shareBody.toString()))
                .andExpect(status().isOk());
        String shareId = read(mvc.perform(get("/api/teacher/notifications").session(other)).andExpect(status().isOk()).andReturn())
                .path("items").get(0).path("payload").path("shareId").asText();
        String copyId = read(mvc.perform(post("/api/teacher/shares/" + shareId + "/accept").session(other).with(csrf()))
                .andExpect(status().isOk()).andReturn()).path("testId").asText();
        JsonNode copy = read(mvc.perform(get("/api/teacher/tests/" + copyId).session(other)).andExpect(status().isOk()).andReturn());
        JsonNode copySettings = copy.path("sections").get(0).path("questions").get(0).path("settings");
        String copyImageId = copySettings.path("mediaId").asText();
        String copyAudioId = copySettings.path("content").get(0).path("mediaId").asText();
        assertNotEquals(imageId, copyImageId);
        assertNotEquals(audioId, copyAudioId);
        mvc.perform(get("/api/teacher/media/" + copyImageId + "/content").session(other)).andExpect(status().isOk());
        mvc.perform(get("/api/teacher/media/" + copyAudioId + "/content").session(other)).andExpect(status().isOk());
        mvc.perform(get("/api/teacher/media/" + copyImageId + "/content").session(teacher)).andExpect(status().isNotFound());
        JsonNode preview = read(mvc.perform(get("/api/teacher/tests/" + copyId + "/preview").session(other))
                .andExpect(status().isOk()).andReturn());
        String previewJson = preview.toString();
        assertTrue(previewJson.contains(copyImageId));
        assertTrue(previewJson.contains(copyAudioId));
    }

    @Test
    void shareKeepsSenderMediaRecordWhenDiskFileMissing() throws Exception {
        String ghostId = read(mvc.perform(multipart("/api/teacher/media")
                .file(new MockMultipartFile("file", "ghost.png", "image/png", pngBytes()))
                .session(teacher).with(csrf())).andExpect(status().isOk()).andReturn()).path("id").asText();
        Files.deleteIfExists(Path.of(MEDIA_DIR).resolve(ghostId + ".png"));
        String recipientId = read(mvc.perform(get("/api/auth/me").session(other)).andExpect(status().isOk()).andReturn())
                .path("id").asText();
        JsonNode test = createTest(teacher);
        String testId = test.path("id").asText();
        String sectionId = test.path("sections").get(0).path("id").asText();
        attachGhostImage(teacher, testId, sectionId, ghostId);
        ObjectNode shareBody = mapper.createObjectNode();
        shareBody.putArray("recipientIds").add(recipientId);
        mvc.perform(json(post("/api/teacher/tests/" + testId + "/share"), teacher, shareBody.toString()))
                .andExpect(status().isOk());
        String declineShareId = read(mvc.perform(get("/api/teacher/notifications").session(other)).andExpect(status().isOk()).andReturn())
                .path("items").get(0).path("payload").path("shareId").asText();
        JsonNode declinePreview = read(mvc.perform(get("/api/teacher/shares/" + declineShareId + "/preview").session(other))
                .andExpect(status().isOk()).andReturn());
        assertTrue(declinePreview.path("sections").get(0).path("questions").get(0).path("settings").path("mediaId").isNull());
        assertFalse(declinePreview.toString().contains(ghostId));
        mvc.perform(post("/api/teacher/shares/" + declineShareId + "/decline").session(other).with(csrf())).andExpect(status().isOk());
        assertSenderMediaRecord(ghostId);

        JsonNode testAccept = createTest(teacher);
        String acceptTestId = testAccept.path("id").asText();
        String acceptSectionId = testAccept.path("sections").get(0).path("id").asText();
        attachGhostImage(teacher, acceptTestId, acceptSectionId, ghostId);
        mvc.perform(json(post("/api/teacher/tests/" + acceptTestId + "/share"), teacher, shareBody.toString()))
                .andExpect(status().isOk());
        String acceptShareId = read(mvc.perform(get("/api/teacher/notifications").session(other)).andExpect(status().isOk()).andReturn())
                .path("items").get(0).path("payload").path("shareId").asText();
        mvc.perform(post("/api/teacher/shares/" + acceptShareId + "/accept").session(other).with(csrf())).andExpect(status().isOk());
        assertSenderMediaRecord(ghostId);
    }

    @Test
    void adminLoginRequiresSecretAndLoginIsThrottled() throws Exception {
        mvc.perform(json(post("/api/auth/login"), null, "{\"email\":\"admin@test.local\",\"password\":\"admin-password\"}"))
                .andExpect(status().isUnauthorized());
        mvc.perform(json(post("/api/auth/login"), null,
                        "{\"email\":\"admin@test.local\",\"password\":\"admin-password\",\"adminSecret\":\"wrong\"}"))
                .andExpect(status().isUnauthorized());
        login("admin@test.local", "admin-password");

        String email = "throttle" + UUID.randomUUID().toString().substring(0, 8) + "@test.local";
        mvc.perform(json(post("/api/admin/users"), admin, mapper.createObjectNode()
                        .put("email", email).put("displayName", "Throttle").put("password", "throttle-password").put("role", "TEACHER").toString()))
                .andExpect(status().isOk());
        String wrong = "{\"email\":\"" + email + "\",\"password\":\"bad-password\"}";
        for (int i = 0; i < 5; i++) {
            mvc.perform(json(post("/api/auth/login"), null, wrong)).andExpect(status().isUnauthorized());
        }
        mvc.perform(json(post("/api/auth/login"), null, "{\"email\":\"" + email + "\",\"password\":\"throttle-password\"}"))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void adminNotifiedWhenTeacherCompletesInviteRegistration() throws Exception {
        JsonNode invite = read(mvc.perform(json(post("/api/admin/invites"), admin, "{\"validDays\":7}"))
                .andExpect(status().isOk()).andReturn());
        String code = invite.path("code").asText();
        String email = "reg" + UUID.randomUUID().toString().substring(0, 8) + "@test.local";
        String displayName = "Иван Преподаватель";
        ObjectNode body = mapper.createObjectNode()
                .put("inviteCode", code)
                .put("email", email)
                .put("displayName", displayName)
                .put("password", "register-password");
        mail.drainOutbox();
        mvc.perform(json(post("/api/auth/register"), null, body.toString())).andExpect(status().isOk());
        String token = tokenFromMail(mail.drainOutbox().getFirst(), "/verify-email?token=");
        mvc.perform(json(post("/api/auth/verify-email"), null, "{\"token\":\"" + token + "\"}"))
                .andExpect(status().isOk());
        JsonNode item = notificationByType(admin, "TEACHER_REGISTERED", 5_000);
        assertTrue(item != null && !item.isNull(), "ожидалось уведомление TEACHER_REGISTERED");
        assertEquals("Новый преподаватель", item.path("title").asText());
        assertEquals(displayName + " зарегистрировался по приглашению", item.path("body").asText());
        assertEquals("/admin/teachers", item.path("link").asText());
    }

    @Test
    void adminNotifiedOnceWhenInviteExpires() throws Exception {
        JsonNode invite = read(mvc.perform(json(post("/api/admin/invites"), admin, "{\"validDays\":7}"))
                .andExpect(status().isOk()).andReturn());
        String code = invite.path("code").asText();
        UUID inviteId = UUID.fromString(invite.path("id").asText());
        inviteCodes.findById(inviteId).ifPresent(row -> {
            row.setExpiresAt(java.time.OffsetDateTime.now().minusHours(1));
            row.setExpiryNotifiedAt(null);
            inviteCodes.save(row);
        });
        notificationTriggers.checkExpiredInvites();
        JsonNode first = notificationByType(admin, "INVITE_EXPIRED", 2_000);
        assertTrue(first != null && !first.isNull());
        assertEquals("Приглашение истекло", first.path("title").asText());
        assertEquals("Приглашение " + code + " истекло", first.path("body").asText());
        assertEquals("/admin/teachers#invites", first.path("link").asText());
        notificationTriggers.checkExpiredInvites();
        assertEquals(1, countNotifications(admin, "INVITE_EXPIRED"));
        assertTrue(inviteCodes.findById(inviteId).map(row -> row.getExpiryNotifiedAt() != null).orElse(false));
    }

    @Test
    void expiredInviteNotifiedOnlyOnceAndSkipsLegacy() throws Exception {
        JsonNode invite = read(mvc.perform(json(post("/api/admin/invites"), admin, "{\"validDays\":1}"))
                .andExpect(status().isOk()).andReturn());
        UUID inviteId = UUID.fromString(invite.path("id").asText());
        java.time.OffsetDateTime past = java.time.OffsetDateTime.now().minusDays(2);
        inviteCodes.findById(inviteId).ifPresent(row -> {
            row.setExpiresAt(past);
            row.setExpiryNotifiedAt(past);
            inviteCodes.save(row);
        });
        int before = countNotifications(admin, "INVITE_EXPIRED");
        notificationTriggers.checkExpiredInvites();
        assertEquals(before, countNotifications(admin, "INVITE_EXPIRED"));
    }

    @Test
    void adminDoesNotGetPasswordNotification() throws Exception {
        try {
            mvc.perform(json(post("/api/auth/password"), admin, "{\"currentPassword\":\"admin-password\",\"newPassword\":\"admin-new-password1\"}"))
                    .andExpect(status().isOk());
            admin = login("admin@test.local", "admin-new-password1");
            awaitNotificationAbsent(admin, "PASSWORD_CHANGED", 3_000);
        } finally {
            admin = login("admin@test.local", "admin-new-password1");
            mvc.perform(json(post("/api/auth/password"), admin, "{\"currentPassword\":\"admin-new-password1\",\"newPassword\":\"admin-password\"}"))
                    .andExpect(status().isOk());
        }
    }

    @Test
    void customSubmitReturnsExplanationsIELTSDoesNot() throws Exception {
        JsonNode test = createTest(teacher);
        String id = test.path("id").asText();
        String sectionId = test.path("sections").get(0).path("id").asText();
        JsonNode meta = read(mvc.perform(get("/api/teacher/tests/" + id).session(teacher)).andExpect(status().isOk()).andReturn());
        ObjectNode settings = (ObjectNode) meta.path("settings").deepCopy();
        settings.put("examType", "CUSTOM");
        settings.put("errorExplanationMode", "after");
        ObjectNode update = mapper.createObjectNode();
        update.put("title", meta.path("title").asText());
        update.put("description", meta.path("description").asText());
        update.set("settings", settings);
        mvc.perform(json(put("/api/teacher/tests/" + id), teacher, update.toString())).andExpect(status().isOk());

        JsonNode filled = addQuestion(teacher, id, sectionId, "SINGLE_CHOICE");
        JsonNode question = filled.path("sections").get(0).path("questions").get(0);
        String correct = question.path("answerKey").path("correctOptionId").asText();
        String wrong = question.path("options").get(0).path("id").asText();
        if (wrong.equals(correct)) {
            wrong = question.path("options").get(1).path("id").asText();
        }
        ObjectNode body = mapper.createObjectNode().put("type", "SINGLE_CHOICE").put("required", true);
        body.set("promptContent", question.path("promptContent"));
        body.set("options", question.path("options"));
        body.set("answerKey", question.path("answerKey"));
        body.set("scoringConfig", question.path("scoringConfig"));
        ObjectNode qSettings = (ObjectNode) question.path("settings").deepCopy();
        qSettings.put("errorExplanation", "The correct answer is option B.");
        body.set("settings", qSettings);
        String questionId = question.path("id").asText();
        mvc.perform(json(put("/api/teacher/tests/" + id + "/questions/" + questionId), teacher, body.toString()))
                .andExpect(status().isOk());

        mvc.perform(post("/api/teacher/tests/" + id + "/publish").session(teacher).with(csrf()))
                .andExpect(status().isOk());
        String token = openDefaultAccess(teacher, id);
        JsonNode attempt = read(mvc.perform(json(post("/api/public/tests/" + token + "/attempts"), null,
                "{\"participantName\":\"Ann\",\"participantEmail\":\"ann@example.com\"}"))
                .andExpect(status().isOk()).andReturn());
        String attemptToken = attempt.path("attemptToken").asText();
        mvc.perform(json(put("/api/public/attempts/" + attemptToken + "/answers/" + questionId), null,
                "{\"optionId\":\"" + wrong + "\"}")).andExpect(status().isOk());
        JsonNode submitted = read(mvc.perform(post("/api/public/attempts/" + attemptToken + "/submit").with(csrf()))
                .andExpect(status().isOk()).andReturn());
        assertTrue(submitted.path("explanations").isArray());
        assertEquals("The correct answer is option B.",
                submitted.path("explanations").get(0).path("explanation").asText());
        assertFalse(submitted.path("explanations").get(0).path("correct").asBoolean());

        JsonNode ieltsTest = createTest(teacher);
        String ieltsId = ieltsTest.path("id").asText();
        String ieltsSectionId = ieltsTest.path("sections").get(0).path("id").asText();
        JsonNode ieltsMeta = read(mvc.perform(get("/api/teacher/tests/" + ieltsId).session(teacher)).andExpect(status().isOk()).andReturn());
        ObjectNode ieltsSettings = (ObjectNode) ieltsMeta.path("settings").deepCopy();
        ieltsSettings.put("examType", "IELTS");
        ieltsSettings.put("errorExplanationMode", "both");
        ObjectNode ieltsUpdate = mapper.createObjectNode();
        ieltsUpdate.put("title", ieltsMeta.path("title").asText());
        ieltsUpdate.put("description", ieltsMeta.path("description").asText());
        ieltsUpdate.set("settings", ieltsSettings);
        mvc.perform(json(put("/api/teacher/tests/" + ieltsId), teacher, ieltsUpdate.toString())).andExpect(status().isOk());
        JsonNode ieltsFilled = addQuestion(teacher, ieltsId, ieltsSectionId, "SINGLE_CHOICE");
        JsonNode ieltsQuestion = ieltsFilled.path("sections").get(0).path("questions").get(0);
        String ieltsCorrect = ieltsQuestion.path("answerKey").path("correctOptionId").asText();
        String ieltsWrong = ieltsQuestion.path("options").get(0).path("id").asText();
        if (ieltsWrong.equals(ieltsCorrect)) {
            ieltsWrong = ieltsQuestion.path("options").get(1).path("id").asText();
        }
        ObjectNode ieltsBody = mapper.createObjectNode().put("type", "SINGLE_CHOICE").put("required", true);
        ieltsBody.set("promptContent", ieltsQuestion.path("promptContent"));
        ieltsBody.set("options", ieltsQuestion.path("options"));
        ieltsBody.set("answerKey", ieltsQuestion.path("answerKey"));
        ieltsBody.set("scoringConfig", ieltsQuestion.path("scoringConfig"));
        ObjectNode ieltsQSettings = (ObjectNode) ieltsQuestion.path("settings").deepCopy();
        ieltsQSettings.put("errorExplanation", "IELTS explanation");
        ieltsBody.set("settings", ieltsQSettings);
        String ieltsQuestionId = ieltsQuestion.path("id").asText();
        mvc.perform(json(put("/api/teacher/tests/" + ieltsId + "/questions/" + ieltsQuestionId), teacher, ieltsBody.toString()))
                .andExpect(status().isOk());
        mvc.perform(post("/api/teacher/tests/" + ieltsId + "/publish").session(teacher).with(csrf()))
                .andExpect(status().isOk());
        String ieltsToken = openDefaultAccess(teacher, ieltsId);
        JsonNode ieltsAttempt = read(mvc.perform(json(post("/api/public/tests/" + ieltsToken + "/attempts"), null,
                "{\"participantName\":\"Bob\",\"participantEmail\":\"bob@example.com\"}"))
                .andExpect(status().isOk()).andReturn());
        String ieltsAttemptToken = ieltsAttempt.path("attemptToken").asText();
        mvc.perform(json(put("/api/public/attempts/" + ieltsAttemptToken + "/answers/" + ieltsQuestionId), null,
                "{\"optionId\":\"" + ieltsWrong + "\"}")).andExpect(status().isOk());
        JsonNode check = read(mvc.perform(json(
                post("/api/public/attempts/" + ieltsAttemptToken + "/answers/" + ieltsQuestionId + "/check"), null,
                "{\"optionId\":\"" + ieltsWrong + "\"}"))
                .andExpect(status().isOk()).andReturn());
        assertTrue(check.path("checked").asBoolean());
        assertFalse(check.has("explanation"));
        mvc.perform(post("/api/public/attempts/" + ieltsAttemptToken + "/submit").with(csrf()))
                .andExpect(status().isOk());
        JsonNode ieltsResult = read(mvc.perform(get("/api/public/attempts/" + ieltsAttemptToken + "/result"))
                .andExpect(status().isOk()).andReturn());
        assertFalse(ieltsResult.has("explanations"));
    }

    private JsonNode notificationByType(MockHttpSession session, String type, long timeoutMs) throws Exception {
        long deadline = System.currentTimeMillis() + timeoutMs;
        while (System.currentTimeMillis() < deadline) {
            for (JsonNode item : read(mvc.perform(get("/api/teacher/notifications").session(session))
                    .andExpect(status().isOk()).andReturn()).path("items")) {
                if (type.equals(item.path("type").asText())) {
                    return item;
                }
            }
            Thread.sleep(50);
        }
        return null;
    }

    private void awaitNotificationAbsent(MockHttpSession session, String type, long timeoutMs) throws Exception {
        JsonNode found = notificationByType(session, type, timeoutMs);
        assertTrue(found == null || found.isNull(), "не ожидалось уведомление " + type);
    }

    private boolean calendarHasTest(JsonNode calendarResponse, String testId) {
        for (JsonNode event : calendarResponse.path("events")) {
            if (testId.equals(event.path("testId").asText())) {
                return true;
            }
        }
        return false;
    }

    private int countNotifications(MockHttpSession session, String type) throws Exception {
        int count = 0;
        for (JsonNode item : read(mvc.perform(get("/api/teacher/notifications?size=50").session(session))
                .andExpect(status().isOk()).andReturn()).path("items")) {
            if (type.equals(item.path("type").asText())) {
                count++;
            }
        }
        return count;
    }

    private JsonNode createTest(MockHttpSession session) throws Exception {
        return read(mvc.perform(json(post("/api/teacher/tests"), session, "{\"title\":\"Reading check\",\"description\":\"\"}"))
                .andExpect(status().isOk()).andReturn());
    }

    private JsonNode addQuestion(MockHttpSession session, String testId, String sectionId, String type) throws Exception {
        JsonNode detail = read(mvc.perform(json(post("/api/teacher/tests/" + testId + "/sections/" + sectionId + "/questions"), session,
                "{\"type\":\"" + type + "\"}")).andExpect(status().isOk()).andReturn());
        JsonNode questions = detail.path("sections").get(0).path("questions");
        String questionId = questions.get(questions.size() - 1).path("id").asText();
        Question demo = new Question();
        engines.applyDemoDefaults(demo, QuestionType.valueOf(type));
        ObjectNode body = mapper.createObjectNode().put("type", type).put("required", true);
        body.set("promptContent", demo.getPromptContent());
        body.set("options", demo.getOptions());
        body.set("answerKey", demo.getAnswerKey());
        body.set("scoringConfig", demo.getScoringConfig());
        body.set("settings", demo.getSettings());
        mvc.perform(json(put("/api/teacher/tests/" + testId + "/questions/" + questionId), session, body.toString()))
                .andExpect(status().isOk());
        return read(mvc.perform(get("/api/teacher/tests/" + testId).session(session)).andExpect(status().isOk()).andReturn());
    }

    private MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder builder, MockHttpSession session, String body) {
        MockHttpServletRequestBuilder request = builder.contentType(MediaType.APPLICATION_JSON).content(body).with(csrf());
        return session == null ? request : request.session(session);
    }

    private JsonNode read(MvcResult result) throws Exception {
        return mapper.readTree(result.getResponse().getContentAsString());
    }

    private static String createMediaDir() {
        try {
            return Files.createTempDirectory("iba-media").toString();
        } catch (Exception exception) {
            throw new IllegalStateException(exception);
        }
    }

    private void attachGhostImage(MockHttpSession session, String testId, String sectionId, String imageId) throws Exception {
        JsonNode filled = addQuestion(session, testId, sectionId, "SINGLE_CHOICE");
        JsonNode question = filled.path("sections").get(0).path("questions").get(0);
        ObjectNode body = mapper.createObjectNode().put("type", "SINGLE_CHOICE").put("required", true);
        body.set("promptContent", question.path("promptContent"));
        body.set("options", question.path("options"));
        body.set("answerKey", question.path("answerKey"));
        body.set("scoringConfig", question.path("scoringConfig"));
        ObjectNode settings = (ObjectNode) question.path("settings").deepCopy();
        settings.put("mediaId", imageId);
        body.set("settings", settings);
        mvc.perform(json(put("/api/teacher/tests/" + testId + "/questions/" + question.path("id").asText()), session, body.toString()))
                .andExpect(status().isOk());
    }

    private void assertSenderMediaRecord(String mediaId) {
        assertTrue(mediaAssets.findById(UUID.fromString(mediaId)).isPresent());
    }

    private static byte[] pngBytes() {
        return new byte[] {
                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
                0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
                0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
                0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, (byte) 0xC4,
                (byte) 0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
                0x54, 0x78, (byte) 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
                0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, (byte) 0xB4, 0x00,
                0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, (byte) 0xAE,
                0x42, 0x60, (byte) 0x82
        };
    }

    private static byte[] mp3Bytes() {
        byte[] bytes = new byte[32];
        bytes[0] = 'I';
        bytes[1] = 'D';
        bytes[2] = '3';
        return bytes;
    }
}
