from django.contrib import admin

from .models import CrispWebhookNotification


@admin.register(CrispWebhookNotification)
class CrispNotificationAdmin(admin.ModelAdmin):
    """Historique en lecture seule : le support passe désormais par Messages."""

    model = CrispWebhookNotification
    list_display = ("event", "timestamp")
    readonly_fields = ("event", "timestamp", "data")

    def has_add_permission(self, *_):
        return False

    def has_change_permission(self, *_):
        return False

    def has_delete_permission(self, *_):
        return False
