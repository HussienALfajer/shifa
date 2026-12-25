ALTER TABLE "app_news" DROP CONSTRAINT "app_news_check", ADD CONSTRAINT "app_news_check" CHECK ("kind" in ('turn', 'turn_near', 'turn_called', 'turn_over', 'turn_back', 'leave_now', 'paper_ready', 'access_changed', 'chart_phone_changed')
        and num_nonnulls("appointment_id", "release_id", "link_id", "queue_id") = 1
        and ("queue_id" is not null) = ("kind" = 'turn')
        and ("appointment_id" is not null) = ("kind" in ('turn_near', 'turn_called', 'turn_over', 'turn_back', 'leave_now'))
        and ("release_id" is not null) = ("kind" = 'paper_ready')
        and ("ahead" is not null) <= ("kind" = 'turn_near')
        and "expires_at" > "created_at");