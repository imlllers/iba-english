ALTER TABLE test_sections
    ADD COLUMN instruction_audio_id UUID;

ALTER TABLE section_parts
    ADD COLUMN instruction_audio_id UUID;