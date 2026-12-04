package com.iba.testing.test;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "test_accesses")
public class TestAccess {

    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "test_id", nullable = false)
    private ExamTest test;

    @Column(name = "public_token", length = 80, unique = true)
    private String publicToken;

    @Column(name = "available_from", nullable = false)
    private OffsetDateTime availableFrom;

    @Column(name = "available_until", nullable = false)
    private OffsetDateTime availableUntil;

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public ExamTest getTest() {
        return test;
    }

    public void setTest(ExamTest test) {
        this.test = test;
    }

    public String getPublicToken() {
        return publicToken;
    }

    public void setPublicToken(String publicToken) {
        this.publicToken = publicToken;
    }

    public OffsetDateTime getAvailableFrom() {
        return availableFrom;
    }

    public void setAvailableFrom(OffsetDateTime availableFrom) {
        this.availableFrom = availableFrom;
    }

    public OffsetDateTime getAvailableUntil() {
        return availableUntil;
    }

    public void setAvailableUntil(OffsetDateTime availableUntil) {
        this.availableUntil = availableUntil;
    }
}