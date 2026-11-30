package com.focusgrow.backend.goal;

import com.focusgrow.backend.user.User;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "GOAL")
@Getter
@NoArgsConstructor
public class Goal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "goal_id")
    private Long goalId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private LocalDate startDate;

    @Column(nullable = false)
    private LocalDate endDate;

    @Column(nullable = false)
    private Integer totalAmount;

    @Column(nullable = false, length = 30)
    private String unit;

    @Column(name = "subject_id", length = 64)
    private String subjectId;

    @Column(name = "category_id", length = 64)
    private String categoryId;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "GOAL_EXCLUDED_DATE", joinColumns = @JoinColumn(name = "goal_id"))
    @Column(name = "excluded_date", nullable = false)
    private Set<LocalDate> excludedDates = new HashSet<>();

    @Column(nullable = false, length = 30)
    private String status;

    @Column(nullable = false)
    private LocalDateTime createdAt;

    public Goal(
            User user,
            String title,
            String description,
            LocalDate startDate,
            LocalDate endDate,
            Integer totalAmount,
            String unit,
            String status
    ) {
        this.user = user;
        this.title = title;
        this.description = description;
        this.startDate = startDate;
        this.endDate = endDate;
        this.totalAmount = totalAmount;
        this.unit = unit;
        this.status = status;
    }
    public void update(
            String title,
            String description,
            LocalDate startDate,
            LocalDate endDate,
            Integer totalAmount,
            String unit,
            String status
    ) {
        if (title != null) this.title = title;
        if (description != null) this.description = description;
        if (startDate != null) this.startDate = startDate;
        if (endDate != null) this.endDate = endDate;
        if (totalAmount != null) this.totalAmount = totalAmount;
        if (unit != null) this.unit = unit;
        if (status != null) this.status = status;
    }

    public void setProgressStatus(String status) { this.status = status; }

    void assignGrouping(String subjectId, String categoryId) {
        this.subjectId = subjectId;
        this.categoryId = categoryId;
    }

    void replaceExcludedDates(Set<LocalDate> dates) {
        excludedDates.clear();
        excludedDates.addAll(dates);
    }

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
