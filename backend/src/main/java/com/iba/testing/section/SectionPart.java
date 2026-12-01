package com.iba.testing.section;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.UUID;

@Entity
@Table(name = "section_parts")
public class SectionPart {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "section_id", nullable = false)
    private TestSection section;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false)
    private String instructions;

    @Column(name = "instruction_audio_id")
    private UUID instructionAudioId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false)
    private JsonNode items;

    @Column(name = "order_index", nullable = false)
    private int orderIndex;

    @Column(name = "time_limit_minutes")
    private Integer timeLimitMinutes;

    @Column(name = "time_limit_seconds")
    private Integer timeLimitSeconds;

    @Column(name = "one_question_per_page")
    private Boolean oneQuestionPerPage;

    @Column(name = "auto_advance_on_timeout")
    private Boolean autoAdvanceOnTimeout;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "example")
    private JsonNode example;

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public TestSection getSection() {
        return section;
    }

    public void setSection(TestSection section) {
        this.section = section;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getInstructions() {
        return instructions;
    }

    public void setInstructions(String instructions) {
        this.instructions = instructions;
    }

    public UUID getInstructionAudioId() {
        return instructionAudioId;
    }

    public void setInstructionAudioId(UUID instructionAudioId) {
        this.instructionAudioId = instructionAudioId;
    }

    public JsonNode getItems() {
        return items;
    }

    public void setItems(JsonNode items) {
        this.items = items;
    }

    public int getOrderIndex() {
        return orderIndex;
    }

    public void setOrderIndex(int orderIndex) {
        this.orderIndex = orderIndex;
    }

    public Integer getTimeLimitMinutes() {
        return timeLimitMinutes;
    }

    public void setTimeLimitMinutes(Integer timeLimitMinutes) {
        this.timeLimitMinutes = timeLimitMinutes;
    }

    public Integer getTimeLimitSeconds() {
        return timeLimitSeconds;
    }

    public void setTimeLimitSeconds(Integer timeLimitSeconds) {
        this.timeLimitSeconds = timeLimitSeconds;
    }

    public Boolean getOneQuestionPerPage() {
        return oneQuestionPerPage;
    }

    public void setOneQuestionPerPage(Boolean oneQuestionPerPage) {
        this.oneQuestionPerPage = oneQuestionPerPage;
    }

    public Boolean getAutoAdvanceOnTimeout() {
        return autoAdvanceOnTimeout;
    }

    public void setAutoAdvanceOnTimeout(Boolean autoAdvanceOnTimeout) {
        this.autoAdvanceOnTimeout = autoAdvanceOnTimeout;
    }

    public JsonNode getExample() {
        return example;
    }

    public void setExample(JsonNode example) {
        this.example = example;
    }
}
