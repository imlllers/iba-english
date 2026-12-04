package com.iba.testing.test;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface TestAccessRepository extends JpaRepository<TestAccess, UUID> {

    Optional<TestAccess> findByPublicToken(String publicToken);

    List<TestAccess> findByTestIdOrderByAvailableFromAsc(UUID testId);

    @Query("""
            select a from TestAccess a
            join fetch a.test t
            where t.owner.id = :ownerId
              and t.status = com.iba.testing.test.TestStatus.PUBLISHED
              and a.publicToken is not null
            """)
    List<TestAccess> findScheduledForOwner(UUID ownerId);

    Optional<TestAccess> findByIdAndTestOwnerId(UUID id, UUID ownerId);

    @Query("""
            select a from TestAccess a
            join fetch a.test t
            where t.status = com.iba.testing.test.TestStatus.PUBLISHED
              and a.publicToken is not null
            """)
    List<TestAccess> findAllWithLiveToken();
}