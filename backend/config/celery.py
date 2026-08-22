import os

from celery import Celery
from celery.schedules import crontab

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("kapilka")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()

app.conf.beat_schedule = {
    # Deadline sweep: withdraws the full balance of any goal whose deadline
    # has passed to the owner's linked card, exactly once per goal. Runs
    # frequently since it's the mechanism that makes "automatic at the
    # deadline" actually timely.
    "auto-withdraw-due-goals": {
        "task": "apps.goals.tasks.auto_withdraw_due_goals",
        "schedule": crontab(minute="*/5"),
    },
}
