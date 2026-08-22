import os

from celery import Celery
from celery.schedules import crontab

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("kapilka")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

app.conf.beat_schedule = {
    "check-expired-campaigns": {
        "task": "apps.campaigns.tasks.check_expired_campaigns",
        "schedule": crontab(minute="*/30"),
    },
    "send-deadline-reminders": {
        "task": "apps.campaigns.tasks.send_deadline_reminders",
        "schedule": crontab(hour=9, minute=0),
    },
    "generate-campaign-statistics": {
        "task": "apps.campaigns.tasks.generate_campaign_statistics",
        "schedule": crontab(hour=0, minute=15),
    },
}
