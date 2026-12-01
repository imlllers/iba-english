package com.iba.testing.question.engine;

import com.fasterxml.jackson.databind.JsonNode;
import com.iba.testing.common.exception.ApiException;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

public final class ContentCheck {

    private static final int MAX_ITEMS = 200;
    private static final int MAX_TEXT = 5000;
    private static final int MAX_CONTENT_ITEMS = 30;
    private static final Set<String> CONTENT_KINDS = Set.of("text", "audio", "video", "image");
    private static final Set<String> EXAMPLE_BLOCK_KINDS = Set.of("text", "image", "audio", "choices");
    private static final Pattern MEDIA_ID = Pattern.compile("^$|^[0-9a-fA-F-]{36}$");

    private final boolean strict;
    private final String examPreset;

    private ContentCheck(boolean strict, String examPreset) {
        this.strict = strict;
        this.examPreset = examPreset;
    }

    public static ContentCheck draft() {
        return new ContentCheck(false, null);
    }

    public static ContentCheck draft(String examPreset) {
        return new ContentCheck(false, examPreset);
    }

    public static ContentCheck publication() {
        return new ContentCheck(true, null);
    }

    public static ContentCheck publication(String examPreset) {
        return new ContentCheck(true, examPreset);
    }

    public boolean toeflFamily() {
        return "TOEFL".equals(examPreset);
    }

    public void shape(boolean condition, String field, String message) {
        if (!condition) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION", message, Map.of(field, message));
        }
    }

    public void complete(boolean condition, String field, String message) {
        if (strict) {
            shape(condition, field, message);
        }
    }

    public void object(JsonNode node, String field) {
        shape(node != null && node.isObject(), field, "Некорректная структура задания");
    }

    public void points(JsonNode scoring, String field) {
        JsonNode value = scoring == null ? null : scoring.get(field);
        shape(value != null && value.isNumber() && value.decimalValue().compareTo(BigDecimal.ZERO) >= 0
                        && value.decimalValue().compareTo(BigDecimal.valueOf(1000)) <= 0,
                "scoringConfig", "Баллы должны быть числом от 0 до 1000");
    }

    public void optionalPoints(JsonNode scoring, String field) {
        if (scoring != null && scoring.has(field)) {
            points(scoring, field);
        }
    }

    public void text(JsonNode node, String field, String label) {
        shape(node == null || node.isMissingNode() || node.isNull() || (node.isTextual() && node.asText().length() <= MAX_TEXT),
                field, label + ": текст слишком длинный или некорректный");
    }

    public Set<String> items(JsonNode array, String field, String label, int min) {
        return items(array, field, label, min, true);
    }

    public Set<String> items(JsonNode array, String field, String label, int min, boolean requireItemText) {
        shape(array != null && array.isArray(), field, label + ": ожидается список");
        shape(array.size() <= MAX_ITEMS, field, label + ": слишком много элементов");
        Set<String> ids = new LinkedHashSet<>();
        boolean filled = true;
        for (JsonNode item : array) {
            shape(item.isObject(), field, label + ": некорректный элемент");
            String id = item.path("id").asText("");
            shape(!id.isBlank() && id.length() <= 100, field, label + ": у элемента нет идентификатора");
            shape(ids.add(id), field, label + ": идентификаторы повторяются");
            text(item.get("text"), field, label);
            if (requireItemText && item.path("text").asText("").isBlank()) {
                filled = false;
            }
        }
        if (requireItemText) {
            complete(filled, field, label + ": заполните текст каждого элемента");
        }
        complete(ids.size() >= min, field, label + ": нужно минимум " + min);
        return ids;
    }

    public void rule(JsonNode rule, String field, String message) {
        shape(rule != null && rule.isObject(), field, "Некорректное правило проверки");
        JsonNode accepted = rule.path("accepted");
        shape(accepted.isMissingNode() || accepted.isArray(), field, "Допустимые ответы должны быть списком");
        boolean any = false;
        for (JsonNode value : accepted) {
            shape(value.isTextual() && value.asText().length() <= MAX_TEXT, field, "Допустимый ответ слишком длинный");
            any = any || !value.asText().isBlank();
        }
        complete(any, field, message);
    }

    public void partExample(JsonNode value, String field) {
        shape(value.isObject(), field, "Пример: ожидается объект");
        JsonNode blocks = value.path("blocks");
        shape(blocks.isArray(), field, "Пример: ожидается список блоков");
        shape(blocks.size() <= MAX_CONTENT_ITEMS, field, "Пример: слишком много блоков");
        Set<String> ids = new LinkedHashSet<>();
        for (JsonNode block : blocks) {
            shape(block.isObject(), field, "Пример: некорректный блок");
            String id = block.path("id").asText("");
            shape(!id.isBlank() && id.length() <= 100 && ids.add(id), field, "Пример: некорректный идентификатор");
            String kind = block.path("kind").asText("");
            shape(EXAMPLE_BLOCK_KINDS.contains(kind), field, "Пример: неизвестный тип блока");
            if ("text".equals(kind)) {
                JsonNode doc = block.path("doc");
                shape(doc.isMissingNode() || (doc.isObject() && "doc".equals(doc.path("type").asText())),
                        field, "Пример: текст должен быть документом редактора");
            } else if ("image".equals(kind) || "audio".equals(kind)) {
                JsonNode media = block.path("mediaId");
                shape(media.isMissingNode() || media.isNull() || (media.isTextual() && MEDIA_ID.matcher(media.asText()).matches()),
                        field, "Пример: некорректный файл");
            } else if ("choices".equals(kind)) {
                JsonNode options = block.path("options");
                shape(options.isArray(), field, "Пример: ожидается список вариантов");
                shape(options.size() >= 2 && options.size() <= 4, field, "Пример: нужно от 2 до 4 вариантов");
                Set<String> optionIds = new LinkedHashSet<>();
                for (JsonNode option : options) {
                    shape(option.isObject(), field, "Пример: некорректный вариант");
                    String optionId = option.path("id").asText("");
                    shape(!optionId.isBlank() && optionIds.add(optionId), field, "Пример: некорректный идентификатор варианта");
                    text(option.get("text"), field, "Пример");
                }
                String correctId = block.path("correctId").asText("");
                shape(!correctId.isBlank() && optionIds.contains(correctId), field, "Пример: укажите правильный вариант");
            }
        }
    }

    public void optionalInstructionAudioId(String raw, String field) {
        if (raw == null || raw.isBlank()) {
            return;
        }
        shape(MEDIA_ID.matcher(raw.trim()).matches(), field, "Некорректный файл инструкции");
    }

    public boolean itemsContainAudio(JsonNode array) {
        if (array == null || !array.isArray()) {
            return false;
        }
        for (JsonNode item : array) {
            if (!item.isObject()) {
                continue;
            }
            if (!"audio".equals(item.path("kind").asText())) {
                continue;
            }
            String mediaId = item.path("mediaId").asText("");
            if (!mediaId.isBlank() && MEDIA_ID.matcher(mediaId).matches()) {
                return true;
            }
        }
        return false;
    }

    public void contentItems(JsonNode array, String field) {
        shape(array != null && array.isArray(), field, "Содержимое: ожидается список");
        shape(array.size() <= MAX_CONTENT_ITEMS, field, "Содержимое: слишком много элементов");
        Set<String> ids = new LinkedHashSet<>();
        for (JsonNode item : array) {
            shape(item.isObject(), field, "Содержимое: некорректный элемент");
            String id = item.path("id").asText("");
            shape(!id.isBlank() && id.length() <= 100 && ids.add(id), field, "Содержимое: некорректный идентификатор");
            String kind = item.path("kind").asText("");
            shape(CONTENT_KINDS.contains(kind), field, "Содержимое: неизвестный тип элемента");
            if ("text".equals(kind)) {
                JsonNode doc = item.path("doc");
                shape(doc.isMissingNode() || (doc.isObject() && "doc".equals(doc.path("type").asText())),
                        field, "Содержимое: текст должен быть документом редактора");
            } else {
                JsonNode media = item.path("mediaId");
                shape(media.isMissingNode() || media.isNull() || (media.isTextual() && MEDIA_ID.matcher(media.asText()).matches()),
                        field, "Содержимое: некорректный файл");
                complete(media.isTextual() && !media.asText().isBlank(), field, "Содержимое: выберите файл для каждого медиа");
            }
        }
    }

    public void criteria(JsonNode settings) {
        JsonNode criteria = settings.path("criteria");
        shape(criteria.isMissingNode() || criteria.isArray(), "settings", "Критерии должны быть списком");
        Set<String> ids = new LinkedHashSet<>();
        for (JsonNode criterion : criteria) {
            String id = criterion.path("id").asText("");
            shape(!id.isBlank() && ids.add(id), "settings", "У критерия должен быть уникальный идентификатор");
            text(criterion.get("label"), "settings", "Критерий");
            complete(!criterion.path("label").asText("").isBlank(), "settings", "Укажите название каждого критерия");
            points(criterion, "maxPoints");
        }
    }
}
