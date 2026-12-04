package com.iba.testing.notification;

import com.iba.testing.attempt.AttemptStatus;
import com.iba.testing.attempt.ResultMailer;
import com.iba.testing.attempt.TestAttemptRepository;
import com.iba.testing.test.TestAccess;
import com.iba.testing.test.TestAccessRepository;
import com.iba.testing.user.UserAccountRepository;
import com.iba.testing.user.UserRole;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

import java.time.Clock;
import java.time.Duration;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.UUID;

@Component
public class NotificationTriggers {

    private static final DateTimeFormatter WHEN = DateTimeFormatter.ofPattern("d MMMM, HH:mm", Locale.forLanguageTag("ru"));
    private static final ZoneId ZONE = ZoneId.of("Europe/Moscow");

    private final NotificationService notifications;
    private final TestAccessRepository testAccesses;
    private final TestAttemptRepository attempts;
    private final UserAccountRepository users;
    private final AdminNotificationService adminNotifications;
    private final Clock clock;

    public NotificationTriggers(
            NotificationService notifications,
            TestAccessRepository testAccesses,
            TestAttemptRepository attempts,
            UserAccountRepository users,
            AdminNotificationService adminNotifications,
            Clock clock
    ) {
        this.notifications = notifications;
        this.testAccesses = testAccesses;
        this.attempts = attempts;
        this.users = users;
        this.adminNotifications = adminNotifications;
        this.clock = clock;
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onNeedsReview(NotificationEvents.AttemptNeedsReview event) {
        String who = event.participantName() == null || event.participantName().isBlank() ? "Участник" : event.participantName();
        notifications.notify(event.ownerId(), NotificationType.REVIEW_NEEDED,
                "Попытка ждёт проверки",
                who + " сдал тест «" + event.testTitle() + "». Часть ответов нужно проверить вручную",
                "/teacher/results/" + event.attemptId(), null);
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onResultEmailFailed(ResultMailer.ResultEmailFailed event) {
        notifications.notify(event.ownerId(), NotificationType.RESULT_EMAIL_FAILED,
                "Письмо с результатом не доставлено",
                "Не удалось отправить результат теста «" + event.testTitle() + "» на " + event.email() + ". Проверьте настройки почты или адрес участника",
                "/teacher/results/" + event.attemptId(), "mail-failed:" + event.attemptId());
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onPasswordChanged(NotificationEvents.PasswordChanged event) {
        if (isAdmin(event.userId())) {
            return;
        }
        notifications.notify(event.userId(), NotificationType.PASSWORD_CHANGED,
                "Пароль изменён",
                "Пароль от вашей учётной записи изменён. Если это были не вы – сразу смените пароль и сообщите администратору",
                "/teacher/settings", null);
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 15_000)
    public void checkTestDates() {
        OffsetDateTime now = OffsetDateTime.now(clock);
        for (TestAccess access : testAccesses.findAllWithLiveToken()) {
            var test = access.getTest();
            UUID owner = test.getOwner().getId();
            String link = "/teacher/calendar";
            OffsetDateTime from = access.getAvailableFrom();
            OffsetDateTime until = access.getAvailableUntil();
            tryNotifyTestOpened(test, access.getId(), from, until, true);
            if (until != null && from != null
                    && Duration.between(from, until).toMinutes() >= 60
                    && until.isAfter(now)
                    && !until.isAfter(now.plusHours(1))) {
                notifications.notify(owner, NotificationType.TEST_CLOSING,
                        "Тест «" + test.getTitle() + "» скоро закроется",
                        "Тест закроется " + WHEN.format(until.atZoneSameInstant(ZONE)),
                        link, closingKey(access.getId(), until));
            }
            if (until != null && !until.isAfter(now) && until.isAfter(now.minusDays(7))) {
                long pending = attempts.countByTestVersionTestIdAndStatus(test.getId(), AttemptStatus.NEEDS_REVIEW);
                String body = pending > 0 ? "Ждут проверки: " + pending : "";
                notifications.notify(owner, NotificationType.TEST_CLOSED,
                        "Тест «" + test.getTitle() + "» закрылся",
                        body,
                        "/teacher/results?testId=" + test.getId(), closedKey(access.getId(), until));
            }
        }
    }

    @Scheduled(fixedDelay = 300_000, initialDelay = 90_000)
    public void checkExpiredInvites() {
        adminNotifications.processExpiredInvites();
    }

    @Scheduled(cron = "0 0 9 * * *", zone = "Europe/Moscow")
    public void remindStaleReviews() {
        String day = LocalDate.now(ZONE).toString();
        for (Object[] row : attempts.countStaleByOwner(AttemptStatus.NEEDS_REVIEW, OffsetDateTime.now(clock).minusDays(3))) {
            UUID owner = (UUID) row[0];
            long count = (Long) row[1];
            notifications.notify(owner, NotificationType.STALE_REVIEW,
                    "Попытки ждут проверки больше 3 дней",
                    "Не проверено попыток: " + count,
                    "/teacher/results?status=NEEDS_REVIEW", "stale:" + day);
        }
    }

    public void reserveTestOpenedDedupe(TestAccess access, OffsetDateTime from) {
        if (from == null || access == null) {
            return;
        }
        UUID owner = access.getTest().getOwner().getId();
        notifications.reserveDedupeKey(owner, openedKey(access.getId(), from));
    }

    public void tryNotifyTestOpened(com.iba.testing.test.ExamTest test, UUID accessId, OffsetDateTime from, OffsetDateTime until, boolean openedWithinLastDay) {
        if (from == null || until == null) {
            return;
        }
        OffsetDateTime now = OffsetDateTime.now(clock);
        if (from.isAfter(now)) {
            return;
        }
        if (openedWithinLastDay && !from.isAfter(now.minusDays(1))) {
            return;
        }
        UUID owner = test.getOwner().getId();
        notifications.notify(owner, NotificationType.TEST_OPENED,
                "Тест «" + test.getTitle() + "» открылся",
                "Участники уже могут проходить тест по ссылке. Тест открыт до " + WHEN.format(until.atZoneSameInstant(ZONE)),
                "/teacher/calendar", openedKey(accessId, from));
    }

    private static String openedKey(UUID accessId, OffsetDateTime moment) {
        return "opened:" + accessId + ":" + moment.toInstant();
    }

    private static String closingKey(UUID accessId, OffsetDateTime moment) {
        return "closing:" + accessId + ":" + moment.toInstant();
    }

    private static String closedKey(UUID accessId, OffsetDateTime moment) {
        return "closed:" + accessId + ":" + moment.toInstant();
    }

    private boolean isAdmin(UUID userId) {
        return users.findById(userId).map(user -> user.getRole() == UserRole.ADMIN).orElse(false);
    }
}