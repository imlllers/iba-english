package com.iba.testing.section;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record PartWriteRequest(
        @NotBlank @Size(max = 200) String title,
        @Size(max = 4000) String instructions,
        String instructionAudioId,
        Integer timeLimitMinutes,
        Integer timeLimitSeconds,
        Boolean oneQuestionPerPage,
        JsonNode items,
        JsonNode example
) {
}
