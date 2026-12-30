// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'dart:convert';
import 'dart:io';

import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:retrofit/retrofit.dart';

import '../models/accept_online_request.dart';
import '../models/accept_platform_ranges_request.dart';
import '../models/account_deletion.dart';
import '../models/account_person.dart';
import '../models/account_recovery.dart';
import '../models/account_recovery_read.dart';
import '../models/account_recovery_request.dart';
import '../models/acknowledge_allergy_request.dart';
import '../models/acknowledged_line.dart';
import '../models/active_clinic.dart';
import '../models/add_account_person.dart';
import '../models/add_addendum_request.dart';
import '../models/add_bundle_request.dart';
import '../models/add_clinic_drug_request.dart';
import '../models/add_diagnosis_request.dart';
import '../models/add_favourite_text_request.dart';
import '../models/add_history_item_request.dart';
import '../models/add_member_request.dart';
import '../models/add_phrase_request.dart';
import '../models/add_prescription_request.dart';
import '../models/add_report_request.dart';
import '../models/add_rx_template_request.dart';
import '../models/add_visit_service_request.dart';
import '../models/add_walk_in_request.dart';
import '../models/add_walk_in_result.dart';
import '../models/addendum.dart';
import '../models/address_answer.dart';
import '../models/agree_to_show_request.dart';
import '../models/agreement_request.dart';
import '../models/allergen_list.dart';
import '../models/announcement.dart';
import '../models/announcement_list.dart';
import '../models/announcement_status.dart';
import '../models/answer_handled.dart';
import '../models/answer_paper_request.dart';
import '../models/answer_plan_request.dart';
import '../models/app_answers.dart';
import '../models/app_config.dart';
import '../models/app_links.dart';
import '../models/app_platform.dart';
import '../models/apply_bundle_request.dart';
import '../models/appointment_card.dart';
import '../models/appointment_detail.dart';
import '../models/appointment_type.dart';
import '../models/appointment_type_list.dart';
import '../models/appointment_type_preview.dart';
import '../models/approval_request.dart';
import '../models/approve_statement_request.dart';
import '../models/approve_verification_request.dart';
import '../models/archive_branch_preview.dart';
import '../models/archive_consent_text_request.dart';
import '../models/area.dart';
import '../models/attach_context.dart';
import '../models/attach_request.dart';
import '../models/attachment_list.dart';
import '../models/attachment_summary.dart';
import '../models/attachment_type.dart';
import '../models/billing_context.dart';
import '../models/billing_currency.dart';
import '../models/billing_settings.dart';
import '../models/blank_sheet.dart';
import '../models/booked_appointment.dart';
import '../models/booking_doctor_list.dart';
import '../models/booking_review.dart';
import '../models/branch.dart';
import '../models/branch_list.dart';
import '../models/branch_service_list.dart';
import '../models/bundle_preview.dart';
import '../models/bundle_preview_request.dart';
import '../models/bundle_scope.dart';
import '../models/calendar_day.dart';
import '../models/calendar_group_by.dart';
import '../models/calendar_month.dart';
import '../models/calendar_week.dart';
import '../models/call_log.dart';
import '../models/cancel_appointment_request.dart';
import '../models/cancel_consent_request.dart';
import '../models/cancel_document_request.dart';
import '../models/cancel_my_appointment_request.dart';
import '../models/cancelled_appointment.dart';
import '../models/cancelled_document.dart';
import '../models/capabilities.dart';
import '../models/change_account_person.dart';
import '../models/change_address_request.dart';
import '../models/change_attachment_request.dart';
import '../models/change_billing_base_request.dart';
import '../models/change_bundle_request.dart';
import '../models/change_clinic_drug_request.dart';
import '../models/change_diagnosis_request.dart';
import '../models/change_history_item_request.dart';
import '../models/change_password_request.dart';
import '../models/change_phrase_request.dart';
import '../models/change_rx_template_request.dart';
import '../models/chart_link.dart';
import '../models/chart_read_page.dart';
import '../models/chart_reads_filter.dart';
import '../models/chart_summary.dart';
import '../models/chart_timeline.dart';
import '../models/check_address_request.dart';
import '../models/check_in_request.dart';
import '../models/check_in_result.dart';
import '../models/check_place_request.dart';
import '../models/city.dart';
import '../models/city_list.dart';
import '../models/clinic_created.dart';
import '../models/clinic_detail.dart';
import '../models/clinic_drug.dart';
import '../models/clinic_drug_search_request.dart';
import '../models/clinic_drugs.dart';
import '../models/clinic_entitlements.dart';
import '../models/clinic_event.dart';
import '../models/clinic_export_notices.dart';
import '../models/clinic_export_page.dart';
import '../models/clinic_export_restart.dart';
import '../models/clinic_export_start.dart';
import '../models/clinic_list.dart';
import '../models/clinic_messaging.dart';
import '../models/clinic_messaging_stopped.dart';
import '../models/clinic_places.dart';
import '../models/clinic_public_address.dart';
import '../models/clinic_setting_list.dart';
import '../models/clinic_settings.dart';
import '../models/clinic_support_grants.dart';
import '../models/clinic_type.dart';
import '../models/clinic_usage.dart';
import '../models/clinical_list.dart';
import '../models/clinical_list_diff.dart';
import '../models/clinical_list_found.dart';
import '../models/clinical_list_items.dart';
import '../models/clinical_list_key.dart';
import '../models/clinical_list_reason_request.dart';
import '../models/clinical_list_version.dart';
import '../models/clinical_list_versions.dart';
import '../models/clinical_lists.dart';
import '../models/clinical_settings.dart';
import '../models/clinical_settings_changes.dart';
import '../models/commission_doctor.dart';
import '../models/commission_rule_request.dart';
import '../models/commission_rules.dart';
import '../models/confirm_appointment_request.dart';
import '../models/confirm_booking_request.dart';
import '../models/confirm_history_item_request.dart';
import '../models/confirm_identity.dart';
import '../models/confirm_my_appointment.dart';
import '../models/consent.dart';
import '../models/consent_code.dart';
import '../models/consent_code_request.dart';
import '../models/consent_kind.dart';
import '../models/consent_kind_texts.dart';
import '../models/consent_on_paper_request.dart';
import '../models/consent_page.dart';
import '../models/consent_print.dart';
import '../models/consent_signed.dart';
import '../models/consent_texts.dart';
import '../models/consent_write_request.dart';
import '../models/copy_bundle_request.dart';
import '../models/correct_vitals_request.dart';
import '../models/count_request.dart';
import '../models/create_announcement_request.dart';
import '../models/create_appointment_request.dart';
import '../models/create_appointment_type_request.dart';
import '../models/create_branch_request.dart';
import '../models/create_clinic_request.dart';
import '../models/create_hold_request.dart';
import '../models/create_patient_field_request.dart';
import '../models/create_patient_request.dart';
import '../models/create_queue_screen.dart';
import '../models/create_room_request.dart';
import '../models/create_schedule_exception_request.dart';
import '../models/create_service_request.dart';
import '../models/decline_online_request.dart';
import '../models/delay_audience.dart';
import '../models/delay_audience_request.dart';
import '../models/delete_account_request.dart';
import '../models/delete_empty_visits_request.dart';
import '../models/deleted_visits.dart';
import '../models/deletion_plan.dart';
import '../models/deletion_proof.dart';
import '../models/deletion_proof_request.dart';
import '../models/dental_favourites.dart';
import '../models/dental_favourites_input.dart';
import '../models/dental_plan.dart';
import '../models/desk_plans.dart';
import '../models/device_key.dart';
import '../models/device_ref.dart';
import '../models/device_returned.dart';
import '../models/diagnosis.dart';
import '../models/diagnosis_search_request.dart';
import '../models/diagnosis_search_result.dart';
import '../models/diagnosis_start.dart';
import '../models/dismiss_announcement_request.dart';
import '../models/doctor_phrase.dart';
import '../models/doctor_public_profile.dart';
import '../models/doctor_search.dart';
import '../models/doctor_search_result.dart';
import '../models/document_view.dart';
import '../models/drug_search_request.dart';
import '../models/drug_search_result.dart';
import '../models/drug_source.dart';
import '../models/drug_start.dart';
import '../models/duplicate_candidates.dart';
import '../models/duplicate_check_request.dart';
import '../models/end_app_link.dart';
import '../models/end_history_item_request.dart';
import '../models/end_review_request.dart';
import '../models/ended_sessions.dart';
import '../models/enter_rate_request.dart';
import '../models/enter_rate_result.dart';
import '../models/entitlement_item.dart';
import '../models/exception_kind.dart';
import '../models/exception_preview.dart';
import '../models/exception_when.dart';
import '../models/expense_photo_request.dart';
import '../models/expense_request.dart';
import '../models/export_job.dart';
import '../models/favourite_diagnosis.dart';
import '../models/favourite_drug_request.dart';
import '../models/favourite_drugs.dart';
import '../models/favourite_list.dart';
import '../models/file_link.dart';
import '../models/file_opening_list.dart';
import '../models/file_viewer_list.dart';
import '../models/finish_task.dart';
import '../models/flag_list.dart';
import '../models/flag_view.dart';
import '../models/float_adjustment_request.dart';
import '../models/follow_up_list.dart';
import '../models/follow_ups_reminded.dart';
import '../models/found_chart_list.dart';
import '../models/free_time.dart';
import '../models/handle_app_answer.dart';
import '../models/health_status.dart';
import '../models/hidden_clinical_list.dart';
import '../models/hide_attachment_request.dart';
import '../models/hide_doctor_parts_request.dart';
import '../models/history_item.dart';
import '../models/history_review_result.dart';
import '../models/history_revisions.dart';
import '../models/hold.dart';
import '../models/home.dart';
import '../models/identity_match.dart';
import '../models/inbox_list.dart';
import '../models/inbox_unread.dart';
import '../models/installment_basis.dart';
import '../models/installment_call_request.dart';
import '../models/installment_call_result.dart';
import '../models/invitation_request.dart';
import '../models/invitation_view.dart';
import '../models/invoice.dart';
import '../models/invoice_currency_request.dart';
import '../models/invoice_list_state.dart';
import '../models/invoice_print.dart';
import '../models/invoice_void_result.dart';
import '../models/issue_invoice_request.dart';
import '../models/issue_prescription_request.dart';
import '../models/issue_report_request.dart';
import '../models/issue_teeth_request.dart';
import '../models/issued_document.dart';
import '../models/join_online_patient.dart';
import '../models/joined_patient.dart';
import '../models/keep_online_patient.dart';
import '../models/lab_cost_request.dart';
import '../models/last_prescription.dart';
import '../models/link_app_attempt.dart';
import '../models/link_found_chart.dart';
import '../models/link_platform_number.dart';
import '../models/link_whats_app.dart';
import '../models/live_statement.dart';
import '../models/live_statement_request.dart';
import '../models/lock_setting_request.dart';
import '../models/make_plan_request.dart';
import '../models/mark_voice_clip_request.dart';
import '../models/marked_voice_clip.dart';
import '../models/member_added.dart';
import '../models/member_detail.dart';
import '../models/member_link_issued.dart';
import '../models/member_list.dart';
import '../models/member_mfa_reset_request.dart';
import '../models/member_phone_request.dart';
import '../models/message_history.dart';
import '../models/message_sent_again.dart';
import '../models/message_text.dart';
import '../models/message_wordings.dart';
import '../models/messaging_events.dart';
import '../models/mfa_enrolled.dart';
import '../models/mfa_passed.dart';
import '../models/mfa_status.dart';
import '../models/mouth.dart';
import '../models/move_my_appointment_request.dart';
import '../models/mute_queue_voice.dart';
import '../models/my_announcements.dart';
import '../models/my_appointment.dart';
import '../models/my_appointment_detail.dart';
import '../models/my_appointment_list.dart';
import '../models/my_clinics.dart';
import '../models/my_device_list.dart';
import '../models/my_patients_impact.dart';
import '../models/my_profile.dart';
import '../models/my_rx_template.dart';
import '../models/my_rx_templates.dart';
import '../models/my_session.dart';
import '../models/my_statements.dart';
import '../models/my_turn.dart';
import '../models/needs_moving.dart';
import '../models/needs_moving_cause.dart';
import '../models/needs_moving_count.dart';
import '../models/no_known_allergy_result.dart';
import '../models/notice_count.dart';
import '../models/notice_list.dart';
import '../models/offer_plan_request.dart';
import '../models/offer_preview.dart';
import '../models/offline_changes.dart';
import '../models/offline_commands_request.dart';
import '../models/offline_commands_result.dart';
import '../models/offline_cursor.dart';
import '../models/offline_snapshot.dart';
import '../models/online_count.dart';
import '../models/online_request_list.dart';
import '../models/online_requests_count.dart';
import '../models/online_rule.dart';
import '../models/online_rule_list.dart';
import '../models/online_type.dart';
import '../models/open_invoice_request.dart';
import '../models/open_session_request.dart';
import '../models/open_support_grant_request.dart';
import '../models/open_visit_request.dart';
import '../models/opened_support_grant.dart';
import '../models/opt_in_poster.dart';
import '../models/order_phrases_request.dart';
import '../models/override_history.dart';
import '../models/owner_action_request.dart';
import '../models/owner_phone_request.dart';
import '../models/pair_queue_screen.dart';
import '../models/paper_answered.dart';
import '../models/paper_detail.dart';
import '../models/paper_list.dart';
import '../models/password_reset_complete.dart';
import '../models/password_reset_request.dart';
import '../models/password_reset_status.dart';
import '../models/patient_alerts.dart';
import '../models/patient_app_settings.dart';
import '../models/patient_appointments_card.dart';
import '../models/patient_appointments_history.dart';
import '../models/patient_balance.dart';
import '../models/patient_chart.dart';
import '../models/patient_command.dart';
import '../models/patient_consent.dart';
import '../models/patient_consents.dart';
import '../models/patient_count.dart';
import '../models/patient_doctors.dart';
import '../models/patient_family.dart';
import '../models/patient_family_request.dart';
import '../models/patient_field_definition.dart';
import '../models/patient_field_definitions.dart';
import '../models/patient_field_key.dart';
import '../models/patient_field_order_request.dart';
import '../models/patient_form_fields.dart';
import '../models/patient_history.dart';
import '../models/patient_home.dart';
import '../models/patient_merge_preview.dart';
import '../models/patient_merge_request.dart';
import '../models/patient_merge_result.dart';
import '../models/patient_movements.dart';
import '../models/patient_plans.dart';
import '../models/patient_realtime_token.dart';
import '../models/patient_search_request.dart';
import '../models/patient_search_results.dart';
import '../models/patient_session.dart';
import '../models/patient_sign_in.dart';
import '../models/patient_sign_in_request.dart';
import '../models/patient_state_change_request.dart';
import '../models/payment_preview.dart';
import '../models/payment_preview_request.dart';
import '../models/payment_request.dart';
import '../models/payment_result.dart';
import '../models/payout_preview.dart';
import '../models/payout_preview_request.dart';
import '../models/payout_request.dart';
import '../models/permission_defaults.dart';
import '../models/person_health.dart';
import '../models/person_list.dart';
import '../models/phone_change.dart';
import '../models/phone_change_request.dart';
import '../models/phone_claim.dart';
import '../models/phone_claim_confirm.dart';
import '../models/phone_claim_find.dart';
import '../models/phone_claim_verified.dart';
import '../models/phone_proof.dart';
import '../models/phrase_book.dart';
import '../models/pick_treatments_request.dart';
import '../models/place_name_request.dart';
import '../models/place_review.dart';
import '../models/plan_account.dart';
import '../models/plan_agreed.dart';
import '../models/plan_answered.dart';
import '../models/plan_bundle.dart';
import '../models/plan_bundles.dart';
import '../models/plan_copy.dart';
import '../models/plan_follow_up_request.dart';
import '../models/plan_follow_up_result.dart';
import '../models/plan_release.dart';
import '../models/plan_reminders_request.dart';
import '../models/plan_request.dart';
import '../models/plan_stopped_charged.dart';
import '../models/plan_treatments.dart';
import '../models/plan_write_request.dart';
import '../models/platform_messaging.dart';
import '../models/platform_rx_templates.dart';
import '../models/platform_support_grants.dart';
import '../models/play_list.dart';
import '../models/prescription.dart';
import '../models/prescription_page.dart';
import '../models/prescription_preview.dart';
import '../models/preview_prescription_request.dart';
import '../models/preview_teeth_request.dart';
import '../models/previous_section.dart';
import '../models/print_document_request.dart';
import '../models/print_profile.dart';
import '../models/print_settings.dart';
import '../models/printed_document.dart';
import '../models/privacy_text.dart';
import '../models/problem.dart';
import '../models/public_clinic.dart';
import '../models/public_day.dart';
import '../models/public_doctor_page.dart';
import '../models/public_free_time.dart';
import '../models/public_next_list.dart';
import '../models/public_page.dart';
import '../models/public_page_figures.dart';
import '../models/public_places.dart';
import '../models/public_poster.dart';
import '../models/public_queue_status.dart';
import '../models/public_type_list.dart';
import '../models/publish_page_request.dart';
import '../models/push_receipts.dart';
import '../models/queue_arrive_result.dart';
import '../models/queue_branch_settings_result.dart';
import '../models/queue_call_entry_request.dart';
import '../models/queue_call_result.dart';
import '../models/queue_card_result.dart';
import '../models/queue_command_request.dart';
import '../models/queue_delay_clear_request.dart';
import '../models/queue_delay_request.dart';
import '../models/queue_delay_result.dart';
import '../models/queue_doctor_setting_result.dart';
import '../models/queue_emergency_request.dart';
import '../models/queue_list.dart';
import '../models/queue_mine.dart';
import '../models/queue_move_request.dart';
import '../models/queue_move_result.dart';
import '../models/queue_next_request.dart';
import '../models/queue_recall_result.dart';
import '../models/queue_room_request.dart';
import '../models/queue_screen_list.dart';
import '../models/queue_screen_result.dart';
import '../models/queue_search_request.dart';
import '../models/queue_search_result.dart';
import '../models/queue_settings.dart';
import '../models/queue_today.dart';
import '../models/queue_voice.dart';
import '../models/queue_walk_in_options.dart';
import '../models/rate_history.dart';
import '../models/rate_scope.dart';
import '../models/rates_now.dart';
import '../models/read_inbox.dart';
import '../models/read_notices.dart';
import '../models/ready_treatments.dart';
import '../models/realtime_token.dart';
import '../models/receipt.dart';
import '../models/receipt_print.dart';
import '../models/receipt_width.dart';
import '../models/recent_patients.dart';
import '../models/reception_code.dart';
import '../models/record_app_consent.dart';
import '../models/record_vitals_request.dart';
import '../models/recover_document_request.dart';
import '../models/recovery_codes.dart';
import '../models/refund_preview.dart';
import '../models/refund_preview_request.dart';
import '../models/refund_request.dart';
import '../models/refund_result.dart';
import '../models/refuse_consent_request.dart';
import '../models/register_device_request.dart';
import '../models/release.dart';
import '../models/remind_follow_ups.dart';
import '../models/renew_recovery_codes.dart';
import '../models/reopen_verification_request.dart';
import '../models/reply.dart';
import '../models/reply_list.dart';
import '../models/report.dart';
import '../models/report_addressees.dart';
import '../models/report_draft.dart';
import '../models/report_file.dart';
import '../models/report_file_list.dart';
import '../models/report_file_request.dart';
import '../models/report_group_by.dart';
import '../models/report_id_list.dart';
import '../models/report_key.dart';
import '../models/report_kind.dart';
import '../models/report_page.dart';
import '../models/report_period.dart';
import '../models/report_rows.dart';
import '../models/report_wordings.dart';
import '../models/reports_home.dart';
import '../models/reschedule_appointment_request.dart';
import '../models/resolve_problem_request.dart';
import '../models/resolved_shift_list.dart';
import '../models/restore_message_wordings.dart';
import '../models/resume_whats_app.dart';
import '../models/return_device_request.dart';
import '../models/return_verification_request.dart';
import '../models/reverse_payout_request.dart';
import '../models/review_booking_request.dart';
import '../models/review_clinical_list_request.dart';
import '../models/review_done.dart';
import '../models/review_prices.dart';
import '../models/reviews.dart';
import '../models/room.dart';
import '../models/room_archive_preview.dart';
import '../models/room_list.dart';
import '../models/room_order_request.dart';
import '../models/safe_deposit_request.dart';
import '../models/save_consent_text_request.dart';
import '../models/save_device.dart';
import '../models/save_health.dart';
import '../models/save_health_sharing.dart';
import '../models/save_message_wordings.dart';
import '../models/save_note_request.dart';
import '../models/save_note_result.dart';
import '../models/save_online_rule_request.dart';
import '../models/save_patient_app_request.dart';
import '../models/save_plan_request.dart';
import '../models/save_prescription_request.dart';
import '../models/save_print_profile_request.dart';
import '../models/save_print_settings_request.dart';
import '../models/save_profile_text_request.dart';
import '../models/save_queue_voice.dart';
import '../models/save_report_request.dart';
import '../models/save_self_request.dart';
import '../models/save_turn_alerts.dart';
import '../models/schedule.dart';
import '../models/schedule_doctor_list.dart';
import '../models/schedule_exception.dart';
import '../models/schedule_exception_list.dart';
import '../models/schedule_preview.dart';
import '../models/scheduling_archive_request.dart';
import '../models/screen_pairing_code.dart';
import '../models/screen_pairing_poll.dart';
import '../models/screen_pairing_state.dart';
import '../models/screen_realtime_token.dart';
import '../models/screen_state.dart';
import '../models/screen_voice_report.dart';
import '../models/search_clinical_list_request.dart';
import '../models/search_verifications_request.dart';
import '../models/send_message_again.dart';
import '../models/send_plan_request.dart';
import '../models/send_summary_request.dart';
import '../models/send_teeth_request.dart';
import '../models/service_detail.dart';
import '../models/service_page.dart';
import '../models/service_rows.dart';
import '../models/service_saved.dart';
import '../models/service_search_request.dart';
import '../models/session.dart';
import '../models/session_day.dart';
import '../models/session_expense_result.dart';
import '../models/session_list.dart';
import '../models/session_movement.dart';
import '../models/session_proof.dart';
import '../models/session_view.dart';
import '../models/set_bring_request.dart';
import '../models/set_doctor_fee_request.dart';
import '../models/set_flag_request.dart';
import '../models/set_online_booking.dart';
import '../models/set_override_request.dart';
import '../models/set_password_request.dart';
import '../models/set_prices_request.dart';
import '../models/set_release_request.dart';
import '../models/set_schedule_request.dart';
import '../models/setting_view.dart';
import '../models/setup_link_issued.dart';
import '../models/setup_link_request.dart';
import '../models/setup_link_view.dart';
import '../models/sign_consent_request.dart';
import '../models/sign_in_birth_year.dart';
import '../models/sign_in_request.dart';
import '../models/sign_visit_request.dart';
import '../models/signing_image_kind.dart';
import '../models/similar_charts.dart';
import '../models/start_consent_request.dart';
import '../models/start_paper_request.dart';
import '../models/start_upload_request.dart';
import '../models/start_voice_pack_request.dart';
import '../models/starter_set_request.dart';
import '../models/statement.dart';
import '../models/statement_list.dart';
import '../models/statement_month.dart';
import '../models/stop_all_messaging.dart';
import '../models/stop_app_file.dart';
import '../models/stop_charged_request.dart';
import '../models/stop_clinic_messaging.dart';
import '../models/stop_page_request.dart';
import '../models/stop_plan_request.dart';
import '../models/stop_preview.dart';
import '../models/stop_preview_request.dart';
import '../models/stop_verification_request.dart';
import '../models/submit_verification_request.dart';
import '../models/subscription.dart';
import '../models/support_grant_view.dart';
import '../models/support_handoff.dart';
import '../models/support_handoff_request.dart';
import '../models/switch_messaging_event.dart';
import '../models/switch_request.dart';
import '../models/take_task.dart';
import '../models/task.dart';
import '../models/task_command.dart';
import '../models/task_count.dart';
import '../models/task_filter.dart';
import '../models/task_list.dart';
import '../models/teeth_copy_preview.dart';
import '../models/teeth_preview.dart';
import '../models/test_push.dart';
import '../models/test_queue_screen.dart';
import '../models/test_whats_app.dart';
import '../models/this_device.dart';
import '../models/ticket.dart';
import '../models/time_zone_preview.dart';
import '../models/time_zone_preview_request.dart';
import '../models/timeline_type.dart';
import '../models/today_document.dart';
import '../models/today_documents.dart';
import '../models/today_documents_request.dart';
import '../models/totp_challenge.dart';
import '../models/totp_enrol_confirm.dart';
import '../models/totp_enrol_start.dart';
import '../models/totp_reenrol_confirm.dart';
import '../models/totp_reenrol_start.dart';
import '../models/type_consent_code.dart';
import '../models/type_preview.dart';
import '../models/type_preview_request.dart';
import '../models/undo_arrival_request.dart';
import '../models/unpaid_invoice_list.dart';
import '../models/unsigned_by_doctor.dart';
import '../models/unsigned_visits.dart';
import '../models/update_announcement_request.dart';
import '../models/update_appointment_type_request.dart';
import '../models/update_billing_settings_request.dart';
import '../models/update_branch_request.dart';
import '../models/update_clinic_request.dart';
import '../models/update_clinic_settings_request.dart';
import '../models/update_clinical_settings_request.dart';
import '../models/update_invoice_request.dart';
import '../models/update_member_request.dart';
import '../models/update_patient_field_request.dart';
import '../models/update_patient_request.dart';
import '../models/update_queue_branch_settings_request.dart';
import '../models/update_queue_doctor_setting_request.dart';
import '../models/update_queue_screen.dart';
import '../models/update_room_request.dart';
import '../models/update_schedule_exception_request.dart';
import '../models/update_service_request.dart';
import '../models/upload.dart';
import '../models/upload_offset.dart';
import '../models/uploaded_file.dart';
import '../models/used_phrase_request.dart';
import '../models/verification_list_key.dart';
import '../models/verification_queue.dart';
import '../models/verification_review.dart';
import '../models/verification_state.dart';
import '../models/visit.dart';
import '../models/visit_brief.dart';
import '../models/visit_plan.dart';
import '../models/visit_release.dart';
import '../models/visit_service.dart';
import '../models/visit_service_choices.dart';
import '../models/visit_summary_draft.dart';
import '../models/vitals_context.dart';
import '../models/vitals_saved.dart';
import '../models/voice_clip_filter.dart';
import '../models/voice_clip_list.dart';
import '../models/voice_mute.dart';
import '../models/voice_pack_change_request.dart';
import '../models/voice_pack_head.dart';
import '../models/voice_pack_list.dart';
import '../models/void_invoice_request.dart';
import '../models/waiting_sessions.dart';
import '../models/waiting_statements.dart';
import '../models/web_deletion.dart';
import '../models/web_deletion_birth_year.dart';
import '../models/web_deletion_confirm.dart';
import '../models/web_deletion_request.dart';
import '../models/whats_app_qr.dart';
import '../models/whats_app_risk.dart';
import '../models/whats_app_state.dart';
import '../models/whats_app_test.dart';
import '../models/whats_app_unlinked.dart';
import '../models/whats_app_version.dart';
import '../models/window_voice_report.dart';
import '../models/withdraw_consent_request.dart';
import '../models/withdraw_plan_request.dart';
import '../models/withdraw_summary_request.dart';
import '../models/write_teeth_request.dart';
import '../models/write_teeth_result.dart';
import '../models/z_report.dart';
import '../models/z_report_width.dart';

part 'core_client.g.dart';

@RestApi()
abstract class CoreClient {
  factory CoreClient(Dio dio, {String? baseUrl}) = _CoreClient;

  /// Book a slot or the next queue number for a chart
  @POST('/appointments')
  Future<AppointmentCard> appointmentsCreate({
    @Body() required CreateAppointmentRequest body,
  });

  /// An appointment with its history and what this member may do
  @GET('/appointments/{id}')
  Future<AppointmentDetail> appointmentsDetail({
    @Path('id') required String id,
  });

  /// Record the patient’s arrival («حضر»), or undo a no-show the same day
  @POST('/appointments/{id}/arrive')
  Future<QueueArriveResult> queueArrive({
    @Path('id') required String id,
    @Body() required QueueCommandRequest body,
  });

  /// Cancel an appointment with a reason; its time (or queue place) is free at once
  @POST('/appointments/{id}/cancel')
  Future<CancelledAppointment> appointmentsCancel({
    @Path('id') required String id,
    @Body() required CancelAppointmentRequest body,
  });

  /// Confirm an appointment with the channel the patient confirmed on
  @POST('/appointments/{id}/confirm')
  Future<AppointmentDetail> appointmentsConfirm({
    @Path('id') required String id,
    @Body() required ConfirmAppointmentRequest body,
  });

  /// An appointment’s messages, newest first, and whether its phone turned them on
  @GET('/appointments/{id}/messages')
  Future<MessageHistory> appointmentsMessages({@Path('id') required String id});

  /// Send an appointment’s message again; after a doubtful send only as a task
  @POST('/appointments/{id}/messages')
  Future<MessageSentAgain> appointmentsSendMessage({
    @Path('id') required String id,
    @Body() required SendMessageAgain body,
  });

  /// Mark a booked, confirmed or waiting appointment of today as a no-show
  @POST('/appointments/{id}/no-show')
  Future<QueueMoveResult> queueNoShow({
    @Path('id') required String id,
    @Body() required QueueCommandRequest body,
  });

  /// Move an appointment (same id) to another time, queue shift, doctor or type
  @POST('/appointments/{id}/reschedule')
  Future<AppointmentDetail> appointmentsReschedule({
    @Path('id') required String id,
    @Body() required RescheduleAppointmentRequest body,
  });

  /// Take back an arrival the patient recorded, until the call; the number stays
  @POST('/appointments/{id}/undo-arrival')
  Future<QueueMoveResult> queueUndoArrival({
    @Path('id') required String id,
    @Body() required UndoArrivalRequest body,
  });

  /// Whether TOTP is enrolled, since when, and recovery codes left
  @GET('/auth/mfa')
  Future<MfaStatus> authMfaStatus();

  /// Pass the second factor for this session; rotates the session cookie
  @POST('/auth/mfa/challenge')
  Future<MfaPassed> authMfaChallenge({@Body() required TotpChallenge body});

  /// Confirm TOTP enrolment with one code; returns the recovery codes once
  @POST('/auth/mfa/enrol/confirm')
  Future<MfaEnrolled> authMfaEnrolConfirm({
    @Body() required TotpEnrolConfirm body,
  });

  /// Start TOTP enrolment: a new key (replaces an unconfirmed one)
  @POST('/auth/mfa/enrol/start')
  Future<TotpEnrolStart> authMfaEnrolStart();

  /// Confirm the new TOTP with a code from the new app; returns new recovery codes once
  @POST('/auth/mfa/re-enrol/confirm')
  Future<RecoveryCodes> authMfaReenrolConfirm({
    @Body() required TotpReenrolConfirm body,
  });

  /// Start moving TOTP to a new phone, confirmed by a current code from the old app
  @POST('/auth/mfa/re-enrol/start')
  Future<TotpEnrolStart> authMfaReenrolStart({
    @Body() required TotpReenrolStart body,
  });

  /// Replace the recovery codes with a new set, confirmed with a TOTP code
  @POST('/auth/mfa/recovery-codes')
  Future<RecoveryCodes> authMfaRecoveryCodes({
    @Body() required RenewRecoveryCodes body,
  });

  /// Change the signed-in person’s password; ends their other sessions
  @POST('/auth/password')
  Future<SessionView> authChangePassword({
    @Body() required ChangePasswordRequest body,
  });

  /// Forgotten password: a code to send from the phone; one answer for every number
  @POST('/auth/password-reset')
  Future<PhoneProof> passwordResetStart({
    @Body() required PasswordResetRequest body,
  });

  /// How a forgotten-password proof stands, for the device that started it
  @GET('/auth/password-reset/{id}')
  Future<PasswordResetStatus> passwordResetRead({
    @Path('id') required String id,
  });

  /// Set a new password after the proof; every session ends and none starts
  @POST('/auth/password-reset/{id}/complete')
  Future<void> passwordResetComplete({
    @Path('id') required String id,
    @Body() required PasswordResetComplete body,
  });

  /// The current session
  @GET('/auth/session')
  Future<SessionView> authSession();

  /// The signed-in person’s sessions
  @GET('/auth/sessions')
  Future<SessionList> authSessions();

  /// End every session of the signed-in person but this one
  @POST('/auth/sessions/end-others')
  Future<EndedSessions> authEndOtherSessions();

  /// End one of the signed-in person’s sessions
  @DELETE('/auth/sessions/{id}')
  Future<void> authEndSession({@Path('id') required String id});

  /// Set the password through a setup link and sign in
  @POST('/auth/setup-link/consume')
  Future<SessionView> authSetupLinkConsume({
    @Body() required SetPasswordRequest body,
  });

  /// What a setup link is for, before the password is set
  @POST('/auth/setup-link/view')
  Future<SetupLinkView> authSetupLinkView({
    @Body() required SetupLinkRequest body,
  });

  /// Sign in with phone and password; sets the session cookie
  @POST('/auth/sign-in')
  Future<SessionView> authSignIn({@Body() required SignInRequest body});

  /// End this session and clear the cookie
  @POST('/auth/sign-out')
  Future<void> authSignOut();

  /// End the support grant of this support session (the one write it may make)
  @POST('/auth/support/end')
  Future<void> authEndSupport();

  /// Exchange a support hand-off for a support session; sets the support cookie
  @POST('/auth/support/session')
  Future<SessionView> authSupportSession({
    @Body() required SupportHandoffRequest body,
  });

  /// Each doctor’s commission rule and its history
  @GET('/billing/commission-rules')
  Future<CommissionRules> billingCommissionRules();

  /// Set a doctor’s commission rule from a date
  @POST('/billing/commission-rules')
  Future<CommissionDoctor> billingCommissionRuleCreate({
    @Body() required CommissionRuleRequest body,
  });

  /// What a billing screen of the branch needs: currencies, units, limits, own session
  @GET('/billing/context')
  Future<BillingContext> billingContext({
    @Query('branchId') required String branchId,
  });

  /// Today’s drafts and unpaid invoices of a branch
  @GET('/billing/invoices')
  Future<UnpaidInvoiceList> billingInvoiceList({
    @Query('branchId') required String branchId,
    @Query('state') required InvoiceListState state,
  });

  /// Open a draft invoice for a chart (and today’s appointment)
  @POST('/billing/invoices')
  Future<Invoice> billingInvoiceOpen({
    @Body() required OpenInvoiceRequest body,
  });

  /// One invoice with its lines, totals and equivalents
  @GET('/billing/invoices/{id}')
  Future<Invoice> billingInvoice({@Path('id') required String id});

  /// Change a draft’s lines and discounts
  @PUT('/billing/invoices/{id}')
  Future<Invoice> billingInvoiceUpdate({
    @Path('id') required String id,
    @Body() required UpdateInvoiceRequest body,
  });

  /// Change a draft’s currency; every line is reconverted
  @POST('/billing/invoices/{id}/currency')
  Future<Invoice> billingInvoiceCurrency({
    @Path('id') required String id,
    @Body() required InvoiceCurrencyRequest body,
  });

  /// Issue a draft with the clinic’s next number of the year
  @POST('/billing/invoices/{id}/issue')
  Future<Invoice> billingInvoiceIssue({
    @Path('id') required String id,
    @Body() required IssueInvoiceRequest body,
  });

  /// Set or clear the lab cost of a line of an issued invoice
  @PUT('/billing/invoices/{id}/lines/{lineId}/lab-cost')
  Future<Invoice> billingInvoiceLabCost({
    @Path('id') required String id,
    @Path('lineId') required String lineId,
    @Body() required LabCostRequest body,
  });

  /// Write the invoice’s installment plan (paid installments kept)
  @PUT('/billing/invoices/{id}/plan')
  Future<Invoice> billingInvoicePlan({
    @Path('id') required String id,
    @Body() required PlanRequest body,
  });

  /// Remind the patient of the plan’s installments, or not
  @PUT('/billing/invoices/{id}/plan/reminders')
  Future<Invoice> billingInvoicePlanReminders({
    @Path('id') required String id,
    @Body() required PlanRemindersRequest body,
  });

  /// The invoice’s A5 print data
  @GET('/billing/invoices/{id}/print')
  Future<InvoicePrint> billingInvoicePrint({
    @Path('id') required String id,
    @Query('copy') String? copy,
    @Query('plan') String? plan,
  });

  /// Void an invoice with a reason, optionally reopening its lines as a new draft
  @POST('/billing/invoices/{id}/void')
  Future<InvoiceVoidResult> billingInvoiceVoid({
    @Path('id') required String id,
    @Body() required VoidInvoiceRequest body,
  });

  /// Attach the photo of an expense’s paper, or another one in its place
  @PUT('/billing/movements/{id}/photo')
  Future<SessionMovement> billingExpensePhotoPut({
    @Path('id') required String id,
    @Body() required ExpensePhotoRequest body,
  });

  /// A link that opens an expense’s photo (writes one audit row)
  @POST('/billing/movements/{id}/photo/link')
  Future<FileLink> billingExpensePhotoLink({@Path('id') required String id});

  /// The patient’s offered plans as reception sees them (one audit row)
  @GET('/billing/patients/{id}/plans')
  Future<DeskPlans> billingPatientPlans({@Path('id') required String id});

  /// The patient’s balance card: owed per currency, credit and the next installment
  @GET('/billing/patients/{patientId}/balance')
  Future<PatientBalance> billingPatientBalance({
    @Path('patientId') required String patientId,
  });

  /// The patient’s billing movements, newest first
  @GET('/billing/patients/{patientId}/movements')
  Future<PatientMovements> billingPatientMovements({
    @Path('patientId') required String patientId,
    @Query('cursor') String? cursor,
  });

  /// Take a payment in any mix of currencies on one receipt, oldest invoice first
  @POST('/billing/payments')
  Future<PaymentResult> billingPayment({@Body() required PaymentRequest body});

  /// The server’s lines of a payment and the change the drawer cannot cover
  @POST('/billing/payments/preview')
  Future<PaymentPreview> billingPaymentPreview({
    @Body() required PaymentPreviewRequest body,
  });

  /// What patients answered from the app and nobody followed up yet
  @GET('/billing/plan-answers')
  Future<AppAnswers> billingPlanAnswers({
    @Query('branchId') String? branchId,
    @Header('x-shifa-background') String? xShifaBackground,
  });

  /// «تمت متابعته»: this answer and those before it leave the list
  @POST('/billing/plan-answers/{id}/handled')
  Future<AnswerHandled> billingPlanAnswerHandled({
    @Path('id') required String id,
    @Body() required HandleAppAnswer body,
  });

  /// What a plan has agreed, done, charged, paid and left in each currency (one audit row)
  @GET('/billing/plans/{id}/account')
  Future<PlanAccount> billingPlanAccount({@Path('id') required String id});

  /// Charge accepted treatments now, to be paid in installments: one invoice per currency
  @POST('/billing/plans/{id}/agreement')
  Future<PlanAgreed> billingPlanAgreement({
    @Path('id') required String id,
    @Body() required AgreementRequest body,
  });

  /// Record what the patient accepts, refuses or has not decided, signed or said
  @POST('/billing/plans/{id}/answers')
  Future<PlanAnswered> billingPlanAnswer({
    @Path('id') required String id,
    @Body() required AnswerPlanRequest body,
  });

  /// Stop the plan or take treatments off it, reducing the invoices they are on, in one act
  @POST('/billing/plans/{id}/stop')
  Future<PlanStoppedCharged> billingPlanStop({
    @Path('id') required String id,
    @Body() required StopChargedRequest body,
  });

  /// What stopping treatments would do to the invoices and the installments; writes nothing
  @POST('/billing/plans/{id}/stop/preview')
  Future<StopPreview> billingPlanStopPreview({
    @Path('id') required String id,
    @Body() required StopPreviewRequest body,
  });

  /// One scope’s rates, newest first, with each change from the previous one
  @GET('/billing/rates')
  Future<RateHistory> billingRateHistory({
    @Query('currency') required BillingCurrency currency,
    @Query('scope') required RateScope scope,
    @Query('limit') int? limit = 50,
    @Query('branchId') String? branchId,
    @Query('cursor') String? cursor,
  });

  /// Enter a rate (clinic or branch), or end a branch rate; append-only
  @POST('/billing/rates')
  Future<EnterRateResult> billingRateEnter({
    @Body() required EnterRateRequest body,
  });

  /// The rates in force in the branch, their states and the rates later today
  @GET('/billing/rates/now')
  Future<RatesNow> billingRatesNow({
    @Query('branchId') required String branchId,
  });

  /// A receipt with its lines and allocation
  @GET('/billing/receipts/{id}')
  Future<Receipt> billingReceipt({@Path('id') required String id});

  /// A receipt’s print data at 58 mm, 80 mm or A5; a second print is a copy
  @GET('/billing/receipts/{id}/print')
  Future<ReceiptPrint> billingReceiptPrint({
    @Path('id') required String id,
    @Query('width') required ReceiptWidth width,
  });

  /// Give money back to cash or credit within what the patient paid
  @POST('/billing/refunds')
  Future<RefundResult> billingRefund({@Body() required RefundRequest body});

  /// The cap of a refund, its lines at give rates and the currencies the drawer lacks
  @POST('/billing/refunds/preview')
  Future<RefundPreview> billingRefundPreview({
    @Body() required RefundPreviewRequest body,
  });

  /// «حسابات تحتاج مراجعة»: treatments whose work and invoice do not agree
  @GET('/billing/reviews')
  Future<Reviews> billingReviews({
    @Query('branchId') String? branchId,
    @Header('x-shifa-background') String? xShifaBackground,
  });

  /// End a row: charge the treatment, reduce its invoice, or leave it with a reason
  @POST('/billing/reviews/{id}/end')
  Future<ReviewDone> billingReviewEnd({
    @Path('id') required String id,
    @Body() required EndReviewRequest body,
  });

  /// What the work of a row may be charged as in its branch, each with its count and amount
  @GET('/billing/reviews/{id}/prices')
  Future<ReviewPrices> billingReviewPrices({@Path('id') required String id});

  /// The active services with the branch’s prices applied
  @GET('/billing/services')
  Future<BranchServiceList> billingBranchServices({
    @Query('branchId') required String branchId,
  });

  /// Add a service to the price list
  @POST('/billing/services')
  Future<ServiceSaved> billingServiceCreate({
    @Body() required CreateServiceRequest body,
  });

  /// Take ready treatments into the price list, with or without a price, all or none
  @POST('/billing/services/dental')
  Future<ServiceRows> billingDentalPick({
    @Body() required PickTreatmentsRequest body,
  });

  /// Shifa’s ready dental treatments, without prices, and which the clinic has
  @GET('/billing/services/dental-ready')
  Future<ReadyTreatments> billingDentalReady();

  /// The doctor’s most used services of the last 30 days in a branch
  @GET('/billing/services/frequent')
  Future<BranchServiceList> billingFrequentServices({
    @Query('branchId') required String branchId,
    @Query('doctorMemberId') required String doctorMemberId,
  });

  /// Price several services at once, all or none; one line of history each
  @PUT('/billing/services/prices')
  Future<ServiceRows> billingPricesSet({
    @Body() required SetPricesRequest body,
  });

  /// The clinic’s price list, searched by name or code (the text in the body)
  @POST('/billing/services/search')
  Future<ServicePage> billingServicesSearch({
    @Body() required ServiceSearchRequest body,
  });

  /// One service with its price history
  @GET('/billing/services/{id}')
  Future<ServiceDetail> billingService({@Path('id') required String id});

  /// Change a service: name, code, price, branch prices, types, or deactivate it
  @PUT('/billing/services/{id}')
  Future<ServiceSaved> billingServiceUpdate({
    @Path('id') required String id,
    @Body() required UpdateServiceRequest body,
  });

  /// A branch day’s cash sessions and its close per currency, never netted
  @GET('/billing/sessions')
  Future<SessionDay> billingSessionDay({
    @Query('branchId') required String branchId,
    @Query('date') required String date,
  });

  /// Open the own cash session in a branch with a float per currency
  @POST('/billing/sessions')
  Future<Session> billingSessionOpen({
    @Body() required OpenSessionRequest body,
  });

  /// The own cash session in the branch, its movements and the last close
  @GET('/billing/sessions/mine')
  Future<MySession> billingSessionMine({
    @Query('branchId') required String branchId,
  });

  /// The cash sessions awaiting approval, of any day, the oldest count first
  @GET('/billing/sessions/waiting')
  Future<WaitingSessions> billingSessionsWaiting({
    @Query('branchId') String? branchId,
    @Query('branches') String? branches,
  });

  /// Approve a session’s difference above the threshold; it closes
  @POST('/billing/sessions/{id}/approve')
  Future<Session> billingSessionApprove({
    @Path('id') required String id,
    @Body() required ApprovalRequest body,
  });

  /// Save the blind count of the own session; expected and difference appear
  @POST('/billing/sessions/{id}/count')
  Future<Session> billingSessionCount({
    @Path('id') required String id,
    @Body() required CountRequest body,
  });

  /// Record an expense paid from the own open session
  @POST('/billing/sessions/{id}/expenses')
  Future<SessionExpenseResult> billingSessionExpense({
    @Path('id') required String id,
    @Body() required ExpenseRequest body,
  });

  /// Add to or take from the own open session’s float
  @POST('/billing/sessions/{id}/float-adjustments')
  Future<Session> billingSessionFloatAdjustment({
    @Path('id') required String id,
    @Body() required FloatAdjustmentRequest body,
  });

  /// Send a session awaiting approval back for a recount
  @POST('/billing/sessions/{id}/recount')
  Future<Session> billingSessionRecount({
    @Path('id') required String id,
    @Body() required ApprovalRequest body,
  });

  /// Remind the cashier of a session left open past its day
  @POST('/billing/sessions/{id}/remind')
  Future<void> billingSessionRemind({@Path('id') required String id});

  /// Take cash from the own open session to the safe
  @POST('/billing/sessions/{id}/safe-deposits')
  Future<Session> billingSessionSafeDeposit({
    @Path('id') required String id,
    @Body() required SafeDepositRequest body,
  });

  /// The Z report’s print data of a counted session
  @GET('/billing/sessions/{id}/z-report')
  Future<ZReport> billingSessionZReport({
    @Path('id') required String id,
    @Query('width') required ZReportWidth width,
  });

  /// The clinic’s billing settings: currencies per branch, units, base, limits, categories
  @GET('/billing/settings')
  Future<BillingSettings> billingSettings();

  /// Save billing settings (what is absent is kept)
  @PUT('/billing/settings')
  Future<BillingSettings> billingSettingsUpdate({
    @Body() required UpdateBillingSettingsRequest body,
  });

  /// Change the base currency before the first financial posting, with a reason
  @POST('/billing/settings/base')
  Future<BillingSettings> billingBaseChange({
    @Body() required ChangeBillingBaseRequest body,
  });

  /// Put the online bookings on the existing chart and archive the new one
  @POST('/booking/online-patients/{patientId}/join')
  Future<JoinedPatient> onlinePatientJoin({
    @Path('patientId') required String patientId,
    @Body() required JoinOnlinePatient body,
  });

  /// They are two people: the new chart stays
  @POST('/booking/online-patients/{patientId}/keep')
  Future<void> onlinePatientKeep({
    @Path('patientId') required String patientId,
    @Body() required KeepOnlinePatient body,
  });

  /// The chart a booking made beside the one it looks like; logged as both opened
  @GET('/booking/online-patients/{patientId}/similar')
  Future<SimilarCharts> onlinePatientSimilar({
    @Path('patientId') required String patientId,
  });

  /// The online rules of a branch’s doctors; a doctor’s own only
  @GET('/booking/online-rules')
  Future<OnlineRuleList> onlineRulesList({
    @Query('branchId') required String branchId,
  });

  /// Save what a doctor’s schedule in a branch offers online
  @PUT('/booking/online-rules/{scheduleId}')
  Future<OnlineRule> onlineRuleSave({
    @Path('scheduleId') required String scheduleId,
    @Body() required SaveOnlineRuleRequest body,
  });

  /// The online bookings and requests that stay when it is switched off
  @GET('/booking/online-rules/{scheduleId}/online-count')
  Future<OnlineCount> onlineRuleCount({
    @Path('scheduleId') required String scheduleId,
  });

  /// The online bookings and moves of a branch that wait for an answer
  @GET('/booking/requests')
  Future<OnlineRequestList> onlineRequestsList({
    @Query('branchId') required String branchId,
    @Query('cursor') String? cursor,
  });

  /// How many wait, and whether the menu shows them
  @GET('/booking/requests/count')
  Future<OnlineRequestsCount> onlineRequestsCount({
    @Query('branchId') required String branchId,
    @Header('x-shifa-background') String? xShifaBackground,
  });

  /// Accept a booking, or a move, whose old time is free at once
  @POST('/booking/requests/{appointmentId}/accept')
  Future<AppointmentCard> onlineRequestAccept({
    @Path('appointmentId') required String appointmentId,
    @Body() required AcceptOnlineRequest body,
  });

  /// Decline with a reason the patient reads; the time is free again
  @POST('/booking/requests/{appointmentId}/decline')
  Future<AppointmentCard> onlineRequestDecline({
    @Path('appointmentId') required String appointmentId,
    @Body() required DeclineOnlineRequest body,
  });

  /// What a patient brings to a type of appointment: one text for every doctor
  @PUT('/booking/types/{typeId}/bring')
  Future<OnlineType> onlineTypeBring({
    @Path('typeId') required String typeId,
    @Body() required SetBringRequest body,
  });

  /// The clinic’s active and archived branches
  @GET('/branches')
  Future<BranchList> branchesList();

  /// Add a branch
  @POST('/branches')
  Future<Branch> branchesCreate({@Body() required CreateBranchRequest body});

  /// Rename a branch or change its address, phone, city and area
  @PATCH('/branches/{id}')
  Future<Branch> branchesUpdate({
    @Path('id') required String id,
    @Body() required UpdateBranchRequest body,
  });

  /// Archive a branch; members left without an active branch are signed out here
  @POST('/branches/{id}/archive')
  Future<Branch> branchesArchive({@Path('id') required String id});

  /// Whether a branch can be archived and whose sessions would end
  @GET('/branches/{id}/archive-preview')
  Future<ArchiveBranchPreview> branchesArchivePreview({
    @Path('id') required String id,
  });

  /// Restore an archived branch
  @POST('/branches/{id}/restore')
  Future<Branch> branchesRestore({@Path('id') required String id});

  /// The bookings a branch zone change shows at another hour or puts outside the hours
  @POST('/branches/{id}/time-zone-preview')
  Future<TimeZonePreview> branchesTimeZonePreview({
    @Path('id') required String id,
    @Body() required TimeZonePreviewRequest body,
  });

  /// What the active clinic may use: features, limits with use, evaluated flags
  @GET('/clinic/capabilities')
  Future<Capabilities> clinicCapabilities();

  /// What a full export would hold, the one there is, and the list of those before
  @GET('/clinic/exports')
  Future<ClinicExportPage> clinicExportPage();

  /// Starts a full export, with the owner’s password and a fresh code
  @POST('/clinic/exports')
  Future<ExportJob> clinicExportStart({
    @Body() required ClinicExportStart body,
  });

  /// The bytes of a part, or of the range asked for, through its link
  @GET('/clinic/exports/content/{token}')
  @DioResponseType(ResponseType.stream)
  Stream<String> clinicExportPartContent({
    @Path('token') required String token,
  });

  /// The exports another owner started that the caller has not put away
  @GET('/clinic/exports/notices')
  Future<ClinicExportNotices> clinicExportNotices();

  /// Stops an export, or deletes it with its parts
  @DELETE('/clinic/exports/{id}')
  Future<ExportJob> clinicExportDelete({@Path('id') required String id});

  /// One export as it is now
  @GET('/clinic/exports/{id}')
  Future<ExportJob> clinicExportStatus({@Path('id') required String id});

  /// Puts the notice of an export away, for the caller alone
  @POST('/clinic/exports/{id}/notice/dismiss')
  Future<void> clinicExportNoticeDismiss({@Path('id') required String id});

  /// A link of five minutes to a part of the caller’s own export
  @POST('/clinic/exports/{id}/parts/{n}/link')
  Future<FileLink> clinicExportPartLink({
    @Path('id') required String id,
    @Path('n') required int n,
  });

  /// Begins a stopped export again, from its beginning
  @POST('/clinic/exports/{id}/restart')
  Future<ExportJob> clinicExportRestart({
    @Path('id') required String id,
    @Body() required ClinicExportRestart body,
  });

  /// Cities and areas a branch may take, and the archived ones a branch of this clinic holds
  @GET('/clinic/places')
  Future<ClinicPlaces> clinicPlaces();

  /// The clinic’s letterhead and layouts; the defaults before the first save
  @GET('/clinic/print-settings')
  Future<PrintSettings> clinicPrintSettings();

  /// Save the letterhead, layouts and branches’ words over the version read
  @PUT('/clinic/print-settings')
  Future<PrintSettings> clinicPrintSettingsSave({
    @Body() required SavePrintSettingsRequest body,
  });

  /// The saved logo
  @GET('/clinic/print-settings/logo')
  @DioResponseType(ResponseType.stream)
  Stream<String> clinicPrintLogo();

  /// The clinic’s settings (automatic sign-out, my patients only)
  @GET('/clinic/settings')
  Future<ClinicSettings> clinicSettings();

  /// Change the clinic’s automatic sign-out or “my patients only”
  @PATCH('/clinic/settings')
  Future<ClinicSettings> clinicUpdateSettings({
    @Body() required UpdateClinicSettingsRequest body,
  });

  /// The clinic’s plan, status, end date, limits with use and enabled features (owner)
  @GET('/clinic/subscription')
  Future<Subscription> clinicSubscription();

  /// The clinic’s open support grants (banner) and every grant (log)
  @GET('/clinic/support-grants')
  Future<ClinicSupportGrants> clinicSupportGrants();

  /// An owner ends a super admin’s support access to the clinic
  @POST('/clinic/support-grants/{id}/end')
  Future<SupportGrantView> clinicEndSupportGrant({
    @Path('id') required String id,
  });

  /// Correct an attachment’s type, date or visit
  @PATCH('/clinical/attachments/{id}')
  Future<AttachmentSummary> clinicalAttachmentChange({
    @Path('id') required String id,
    @Body() required ChangeAttachmentRequest body,
  });

  /// Hide an attachment made by mistake, with a reason
  @POST('/clinical/attachments/{id}/hide')
  Future<AttachmentSummary> clinicalAttachmentHide({
    @Path('id') required String id,
    @Body() required HideAttachmentRequest body,
  });

  /// A link that opens the file (writes one `clinical.attachment_opened` audit row)
  @POST('/clinical/attachments/{id}/link')
  Future<FileLink> clinicalAttachmentLink({@Path('id') required String id});

  /// Show an attachment to the patient, or hide it; by a doctor treating them
  @PUT('/clinical/attachments/{id}/release')
  Future<Release> clinicalAttachmentRelease({
    @Path('id') required String id,
    @Body() required SetReleaseRequest body,
  });

  /// Show a hidden attachment again
  @POST('/clinical/attachments/{id}/restore')
  Future<AttachmentSummary> clinicalAttachmentRestore({
    @Path('id') required String id,
  });

  /// An image’s small picture (never kept by the browser: hold it in memory)
  @GET('/clinical/attachments/{id}/thumbnail')
  @DioResponseType(ResponseType.stream)
  Stream<String> clinicalAttachmentThumbnail({@Path('id') required String id});

  /// The letterhead of the active branch with a doctor’s name, for an outage
  @GET('/clinical/blank-sheet')
  Future<BlankSheet> clinicalBlankSheet({
    @Query('doctorId') required String doctorId,
  });

  /// «باقاتي», or those the clinic’s other doctors share
  @GET('/clinical/bundles')
  Future<PlanBundles> clinicalBundles({
    @Query('scope') required BundleScope scope,
  });

  /// Keep a bundle, from scratch or from one’s own visit
  @POST('/clinical/bundles')
  Future<PlanBundle> clinicalBundleAdd({
    @Body() required AddBundleRequest body,
  });

  /// Delete one’s bundle; copies of it and what it was applied to stay
  @DELETE('/clinical/bundles/{id}')
  Future<void> clinicalBundleRemove({
    @Path('id') required String id,
    @Query('expectVersion') required int expectVersion,
  });

  /// Change one’s bundle: its name, its parts and whether it is shared
  @PUT('/clinical/bundles/{id}')
  Future<PlanBundle> clinicalBundleChange({
    @Path('id') required String id,
    @Body() required ChangeBundleRequest body,
  });

  /// Copy a bundle to one’s own, not shared; a name already used gains a number
  @POST('/clinical/bundles/{id}/copy')
  Future<PlanBundle> clinicalBundleCopy({
    @Path('id') required String id,
    @Body() required CopyBundleRequest body,
  });

  /// Add a drug of the clinic’s own; a repeated command answers what it added
  @POST('/clinical/clinic-drugs')
  Future<ClinicDrug> clinicalClinicDrugAdd({
    @Body() required AddClinicDrugRequest body,
  });

  /// «أدوية العيادة»: the clinic’s own drugs, active or archived
  @POST('/clinical/clinic-drugs/search')
  Future<ClinicDrugs> clinicalClinicDrugsSearch({
    @Body() required ClinicDrugSearchRequest body,
  });

  /// Change, archive or restore a clinic drug; issued documents keep the old text
  @PATCH('/clinical/clinic-drugs/{id}')
  Future<ClinicDrug> clinicalClinicDrugChange({
    @Path('id') required String id,
    @Body() required ChangeClinicDrugRequest body,
  });

  /// The texts of the six kinds of consent: the clinic’s own and Shifa’s
  @GET('/clinical/consent-texts')
  Future<ConsentTexts> consentTexts();

  /// Write the clinic’s own text of a kind: its next version
  @PUT('/clinical/consent-texts/{kind}')
  Future<ConsentKindTexts> consentTextSave({
    @Path('kind') required ConsentKind kind,
    @Body() required SaveConsentTextRequest body,
  });

  /// Stop offering the clinic’s own text of a kind; its versions stay
  @POST('/clinical/consent-texts/{kind}/archive')
  Future<ConsentKindTexts> consentTextArchive({
    @Path('kind') required ConsentKind kind,
    @Body() required ArchiveConsentTextRequest body,
  });

  /// One consent (audited)
  @GET('/clinical/consents/{id}')
  Future<Consent> consentGet({@Path('id') required String id});

  /// A consent made by mistake, by its own dentist: it covers nothing
  @POST('/clinical/consents/{id}/cancel')
  Future<Consent> consentCancel({
    @Path('id') required String id,
    @Body() required CancelConsentRequest body,
  });

  /// Hand the device to the patient: the whole session answers `with_patient` from now on
  @POST('/clinical/consents/{id}/hand-over')
  Future<void> consentHandOver({
    @Path('id') required String id,
    @Body() required ConsentWriteRequest body,
  });

  /// «موقّعة على الورق»: the photo of the signed paper and the day; it gets its number
  @POST('/clinical/consents/{id}/paper')
  Future<Consent> consentOnPaper({
    @Path('id') required String id,
    @Body() required ConsentOnPaperRequest body,
  });

  /// The page with empty lines, to be signed by hand (audited)
  @POST('/clinical/consents/{id}/print')
  Future<ConsentPrint> consentPrint({@Path('id') required String id});

  /// «رفض المريض», signed or not
  @POST('/clinical/consents/{id}/refuse')
  Future<Consent> consentRefuse({
    @Path('id') required String id,
    @Body() required RefuseConsentRequest body,
  });

  /// The patient takes a signed consent back; the document stays, marked
  @POST('/clinical/consents/{id}/withdraw')
  Future<Consent> consentWithdraw({
    @Path('id') required String id,
    @Body() required WithdrawConsentRequest body,
  });

  /// The dental treatments a plan can hold in a branch, with its prices
  @GET('/clinical/dental-services')
  Future<PlanTreatments> clinicalDentalServices({
    @Query('branchId') String? branchId,
  });

  /// Search the live curated list by Arabic name (normalised), English name or code
  @POST('/clinical/diagnoses/search')
  Future<DiagnosisSearchResult> clinicalDiagnosesSearch({
    @Body() required DiagnosisSearchRequest body,
  });

  /// The picker before typing: the list’s state, the patient’s problems, favourites, recent (writes one `clinical.chart_viewed` audit row)
  @GET('/clinical/diagnoses/start')
  Future<DiagnosisStart> clinicalDiagnosesStart({
    @Query('patientId') required String patientId,
  });

  /// Papers issued today in the active branch, without their content
  @POST('/clinical/documents/today')
  Future<TodayDocuments> clinicalDocumentsToday({
    @Body() required TodayDocumentsRequest body,
  });

  /// An issued document (writes one `clinical.document_opened` audit row)
  @GET('/clinical/documents/{id}')
  Future<DocumentView> clinicalDocumentGet({@Path('id') required String id});

  /// Cancel one’s own document with a reason, also after the visit is signed
  @POST('/clinical/documents/{id}/cancel')
  Future<CancelledDocument> clinicalDocumentCancel({
    @Path('id') required String id,
    @Body() required CancelDocumentRequest body,
  });

  /// The stored PDF; of a cancelled document, a PDF that says so
  @GET('/clinical/documents/{id}/file')
  @DioResponseType(ResponseType.stream)
  Stream<String> clinicalDocumentFile({@Path('id') required String id});

  /// The page to print now, as an original, a copy or cancelled; one record for a command
  @POST('/clinical/documents/{id}/prints')
  Future<PrintedDocument> clinicalDocumentPrint({
    @Path('id') required String id,
    @Body() required PrintDocumentRequest body,
  });

  /// The paper of a document cancelled after printing was taken back
  @POST('/clinical/documents/{id}/recovered')
  Future<TodayDocument> clinicalDocumentRecovered({
    @Path('id') required String id,
    @Body() required RecoverDocumentRequest body,
  });

  /// Show one’s own document to the patient, or hide it
  @PUT('/clinical/documents/{id}/release')
  Future<Release> clinicalDocumentRelease({
    @Path('id') required String id,
    @Body() required SetReleaseRequest body,
  });

  /// Drugs by Arabic or Latin, generic or trade name
  @POST('/clinical/drugs/search')
  Future<DrugSearchResult> clinicalDrugsSearch({
    @Body() required DrugSearchRequest body,
  });

  /// What the drug search offers before typing: favourites and recent drugs
  @GET('/clinical/drugs/start')
  Future<DrugStart> clinicalDrugsStart();

  /// Change an active item’s fields or its flag; what it was is kept
  @PATCH('/clinical/history/{id}')
  Future<HistoryItem> clinicalHistoryChange({
    @Path('id') required String id,
    @Body() required ChangeHistoryItemRequest body,
  });

  /// «أكّده»: a doctor confirms what the patient said; its source becomes the clinic
  @POST('/clinical/history/{id}/confirm')
  Future<HistoryItem> clinicalHistoryConfirm({
    @Path('id') required String id,
    @Body() required ConfirmHistoryItemRequest body,
  });

  /// «لم يعد قائماً»: end an item on a date with a reason; never deleted
  @POST('/clinical/history/{id}/end')
  Future<HistoryItem> clinicalHistoryEnd({
    @Path('id') required String id,
    @Body() required EndHistoryItemRequest body,
  });

  /// What an item was before each change (writes one `clinical.chart_viewed` audit row)
  @GET('/clinical/history/{id}/revisions')
  Future<HistoryRevisions> clinicalHistoryRevisions({
    @Path('id') required String id,
  });

  /// The common agents of the allergy editor
  @GET('/clinical/lists/allergens')
  Future<AllergenList> clinicalAllergens();

  /// The chart’s head and its alert chips, critical first
  @GET('/clinical/patients/{id}/alerts')
  Future<PatientAlerts> clinicalPatientAlerts({@Path('id') required String id});

  /// What the attach form needs: the visits to link to and the day’s count
  @GET('/clinical/patients/{id}/attach-context')
  Future<AttachContext> clinicalAttachContext({@Path('id') required String id});

  /// The chart’s attachments, newest first; without the notes, one’s own alone
  @GET('/clinical/patients/{id}/attachments')
  Future<AttachmentList> clinicalAttachments({
    @Path('id') required String id,
    @Query('includeHidden') String? includeHidden,
    @Query('type') AttachmentType? type,
  });

  /// Attach a sent file to the chart, with its type, date and perhaps its visit
  @POST('/clinical/patients/{id}/attachments')
  Future<AttachmentSummary> clinicalAttach({
    @Path('id') required String id,
    @Body() required AttachRequest body,
  });

  /// The treatments of a chart that need a consent, and its consents
  @GET('/clinical/patients/{id}/consents')
  Future<PatientConsents> patientConsents({@Path('id') required String id});

  /// Start a consent: its text, treatments and teeth are frozen now
  @POST('/clinical/patients/{id}/consents')
  Future<Consent> consentStart({
    @Path('id') required String id,
    @Body() required StartConsentRequest body,
  });

  /// A chart’s history (writes one `clinical.chart_viewed` audit row)
  @GET('/clinical/patients/{id}/history')
  Future<PatientHistory> clinicalHistory({@Path('id') required String id});

  /// Add an item to a chart’s history
  @POST('/clinical/patients/{id}/history')
  Future<HistoryItem> clinicalHistoryAdd({
    @Path('id') required String id,
    @Body() required AddHistoryItemRequest body,
  });

  /// State «لا حساسية معروفة»; one already stated stays
  @PUT('/clinical/patients/{id}/history/no-known-allergy')
  Future<NoKnownAllergyResult> clinicalNoKnownAllergy({
    @Path('id') required String id,
  });

  /// Stamp the whole history as reviewed today («راجعتُه اليوم»)
  @POST('/clinical/patients/{id}/history/reviewed')
  Future<HistoryReviewResult> clinicalHistoryReviewed({
    @Path('id') required String id,
  });

  /// «آخر وصفة»: the lines of the chart’s last issued prescription, to copy
  @GET('/clinical/patients/{id}/last-prescription')
  Future<LastPrescription> clinicalLastPrescription({
    @Path('id') required String id,
  });

  /// The patient’s dental plans, and what a new one can take (writes one `dental.chart_viewed` audit row)
  @GET('/clinical/patients/{id}/plans')
  Future<PatientPlans> clinicalPatientPlans({
    @Path('id') required String id,
    @Query('branchId') String? branchId,
  });

  /// A new draft from planned records of the chart, by a dentist; no visit is needed
  @POST('/clinical/patients/{id}/plans')
  Future<DentalPlan> clinicalPlanMake({
    @Path('id') required String id,
    @Body() required MakePlanRequest body,
  });

  /// Begin a report from a visit or the chart, or go on with one’s open draft of that kind there (writes one `clinical.chart_viewed` audit row)
  @POST('/clinical/patients/{id}/reports')
  Future<ReportDraft> clinicalReportAdd({
    @Path('id') required String id,
    @Body() required AddReportRequest body,
  });

  /// The chart’s cards: problems, medications, last visits, vitals trend
  @GET('/clinical/patients/{id}/summary')
  Future<ChartSummary> clinicalChartSummary({@Path('id') required String id});

  /// The dental chart, ended records too (writes one `dental.chart_viewed` audit row)
  @GET('/clinical/patients/{id}/teeth')
  Future<Mouth> clinicalMouth({
    @Path('id') required String id,
    @Query('visitId') String? visitId,
  });

  /// Issue the mouth of a day as a numbered document, which nothing recorded later changes
  @POST('/clinical/patients/{id}/teeth/issue')
  Future<IssuedDocument> clinicalTeethIssue({
    @Path('id') required String id,
    @Body() required IssueTeethRequest body,
  });

  /// The mouth of a day as it would be printed, by a dentist (writes one `dental.chart_viewed` audit row)
  @POST('/clinical/patients/{id}/teeth/preview')
  Future<TeethPreview> clinicalTeethPreview({
    @Path('id') required String id,
    @Body() required PreviewTeethRequest body,
  });

  /// The chart’s visits, files and documents newest first, by page, by type and doctor
  @GET('/clinical/patients/{id}/timeline')
  Future<ChartTimeline> clinicalChartTimeline({
    @Path('id') required String id,
    @Query('type') TimelineType? type = TimelineType.all,
    @Query('before') String? before,
    @Query('doctorId') String? doctorId,
  });

  /// Save the whole draft, or the change of what was offered, which stays as it is
  @PUT('/clinical/plans/{id}')
  Future<DentalPlan> clinicalPlanSave({
    @Path('id') required String id,
    @Body() required SavePlanRequest body,
  });

  /// Drop the change of an offered plan; the offer stands as it is
  @POST('/clinical/plans/{id}/draft/discard')
  Future<DentalPlan> clinicalPlanDiscard({
    @Path('id') required String id,
    @Body() required PlanWriteRequest body,
  });

  /// Offer the plan: a numbered version with its prices, issued as a document
  @POST('/clinical/plans/{id}/offer')
  Future<DentalPlan> clinicalPlanOffer({
    @Path('id') required String id,
    @Body() required OfferPlanRequest body,
  });

  /// The draft as it would be printed if it were offered now (one audit row)
  @GET('/clinical/plans/{id}/paper')
  Future<OfferPreview> clinicalPlanPaper({
    @Path('id') required String id,
    @Query('day') String? day,
  });

  /// Send the latest offer to the patient’s app
  @PUT('/clinical/plans/{id}/release')
  Future<PlanRelease> clinicalPlanSend({
    @Path('id') required String id,
    @Body() required SendPlanRequest body,
  });

  /// The latest offer as the patient would read it (one audit row); nothing is sent
  @GET('/clinical/plans/{id}/release/preview')
  Future<PlanCopy> clinicalPlanReleasePreview({@Path('id') required String id});

  /// Take the plan back from the patient’s app; what was answered stays
  @POST('/clinical/plans/{id}/release/withdraw')
  Future<PlanRelease> clinicalPlanWithdraw({
    @Path('id') required String id,
    @Body() required WithdrawPlanRequest body,
  });

  /// Stop the plan, or take treatments off it, with a reason
  @POST('/clinical/plans/{id}/stop')
  Future<DentalPlan> clinicalPlanStop({
    @Path('id') required String id,
    @Body() required StopPlanRequest body,
  });

  /// Become the dentist of the plan
  @POST('/clinical/plans/{id}/take-over')
  Future<DentalPlan> clinicalPlanTakeOver({
    @Path('id') required String id,
    @Body() required PlanWriteRequest body,
  });

  /// Delete one’s own draft
  @DELETE('/clinical/prescriptions/{id}')
  Future<void> clinicalPrescriptionDiscard({
    @Path('id') required String id,
    @Query('expectVersion') required int expectVersion,
  });

  /// A prescription’s draft with the alerts (writes one `clinical.visit_viewed` audit row)
  @GET('/clinical/prescriptions/{id}')
  Future<PrescriptionPage> clinicalPrescriptionGet({
    @Path('id') required String id,
  });

  /// Save the draft whole over the version it was typed on; checks every line again
  @PUT('/clinical/prescriptions/{id}')
  Future<Prescription> clinicalPrescriptionSave({
    @Path('id') required String id,
    @Body() required SavePrescriptionRequest body,
  });

  /// Issue one’s own draft: a number, frozen content; issued already, it answers its document
  @POST('/clinical/prescriptions/{id}/issue')
  Future<IssuedDocument> clinicalPrescriptionIssue({
    @Path('id') required String id,
    @Body() required IssuePrescriptionRequest body,
  });

  /// Keep a drug that meets a recorded allergy, with the reason; one audit row
  @PUT('/clinical/prescriptions/{id}/lines/{lineId}/acknowledgement')
  Future<AcknowledgedLine> clinicalAllergyAcknowledge({
    @Path('id') required String id,
    @Path('lineId') required String lineId,
    @Body() required AcknowledgeAllergyRequest body,
  });

  /// The page as it would be issued now, without a number; nothing is kept
  @POST('/clinical/prescriptions/{id}/preview')
  Future<PrescriptionPreview> clinicalPrescriptionPreview({
    @Path('id') required String id,
    @Body() required PreviewPrescriptionRequest body,
  });

  /// Resolve a problem of a chart on a date
  @POST('/clinical/problems/{id}/resolve')
  Future<Problem> clinicalProblemResolve({
    @Path('id') required String id,
    @Body() required ResolveProblemRequest body,
  });

  /// Suggested sentences for a kind of report
  @GET('/clinical/report-wording')
  Future<ReportWordings> clinicalReportWording({
    @Query('kind') required ReportKind kind,
  });

  /// Delete one’s own draft
  @DELETE('/clinical/reports/{id}')
  Future<void> clinicalReportDiscard({
    @Path('id') required String id,
    @Query('expectVersion') required int expectVersion,
  });

  /// One’s own report’s draft (writes one `clinical.chart_viewed` audit row)
  @GET('/clinical/reports/{id}')
  Future<ReportPage> clinicalReportGet({@Path('id') required String id});

  /// Save the draft whole over the version it was typed on
  @PUT('/clinical/reports/{id}')
  Future<ReportDraft> clinicalReportSave({
    @Path('id') required String id,
    @Body() required SaveReportRequest body,
  });

  /// Issue one’s own report: a number, frozen content; issued already, it answers its document
  @POST('/clinical/reports/{id}/issue')
  Future<IssuedDocument> clinicalReportIssue({
    @Path('id') required String id,
    @Body() required IssueReportRequest body,
  });

  /// «قوالب شفاء»: the platform’s prescription templates, while the drug list is live too
  @GET('/clinical/rx-templates')
  Future<PlatformRxTemplates> clinicalRxTemplates();

  /// The clinic’s reference ranges, the platform’s defaults behind them, the unsigned period
  @GET('/clinical/settings')
  Future<ClinicalSettings> clinicalSettingsGet();

  /// Set or restore reference ranges and the unsigned period; new readings only
  @PUT('/clinical/settings')
  Future<ClinicalSettings> clinicalSettingsUpdate({
    @Body() required UpdateClinicalSettingsRequest body,
  });

  /// Take the platform’s new default ranges; the clinic’s own values stay
  @POST('/clinical/settings/accept-platform-version')
  Future<ClinicalSettings> clinicalSettingsAcceptPlatform({
    @Body() required AcceptPlatformRangesRequest body,
  });

  /// «سجل التغييرات»: who changed which range or period, when, before and after
  @GET('/clinical/settings/changes')
  Future<ClinicalSettingsChanges> clinicalSettingsChanges({
    @Query('before') String? before,
  });

  /// Open a visit for an appointment in the room, or one without an appointment, as its doctor
  @POST('/clinical/visits')
  Future<Visit> clinicalVisitOpen({@Body() required OpenVisitRequest body});

  /// The visit of an appointment (writes one `clinical.visit_viewed` audit row)
  @GET('/clinical/visits/by-appointment/{appointmentId}')
  Future<Visit> clinicalVisitByAppointment({
    @Path('appointmentId') required String appointmentId,
  });

  /// Delete one’s own empty drafts
  @POST('/clinical/visits/delete-empty')
  Future<DeletedVisits> clinicalDeleteEmpty({
    @Body() required DeleteEmptyVisitsRequest body,
  });

  /// One’s own drafts to sign, those that are empty, and new addenda on one’s visits
  @GET('/clinical/visits/unsigned')
  Future<UnsignedVisits> clinicalUnsigned();

  /// How many overdue drafts each doctor of the clinic has, those who left too
  @GET('/clinical/visits/unsigned/by-doctor')
  Future<UnsignedByDoctor> clinicalUnsignedByDoctor();

  /// One visit with its note (writes one `clinical.visit_viewed` audit row)
  @GET('/clinical/visits/{id}')
  Future<Visit> clinicalVisitGet({@Path('id') required String id});

  /// Write an addendum on a signed visit; it never changes, and its doctor is told
  @POST('/clinical/visits/{id}/addenda')
  Future<Addendum> clinicalAddendumAdd({
    @Path('id') required String id,
    @Body() required AddAddendumRequest body,
  });

  /// A visit in its timeline row (writes one `clinical.visit_viewed` audit row)
  @GET('/clinical/visits/{id}/brief')
  Future<VisitBrief> clinicalVisitBrief({@Path('id') required String id});

  /// What a bundle would add to one’s own draft visit (writes one `clinical.visit_viewed` audit row)
  @POST('/clinical/visits/{id}/bundle-preview')
  Future<BundlePreview> clinicalBundlePreview({
    @Path('id') required String id,
    @Body() required BundlePreviewRequest body,
  });

  /// Add the ticked parts of a bundle to one’s own draft visit, all of them or none
  @POST('/clinical/visits/{id}/bundles')
  Future<VisitPlan> clinicalBundleApply({
    @Path('id') required String id,
    @Body() required ApplyBundleRequest body,
  });

  /// Take out all a bundle added; asked again, it answers the visit as it is
  @DELETE('/clinical/visits/{id}/bundles/{applicationId}')
  Future<VisitPlan> clinicalBundleUndo({
    @Path('id') required String id,
    @Path('applicationId') required String applicationId,
  });

  /// Add a diagnosis to one’s own draft visit, from the list or as free text
  @POST('/clinical/visits/{id}/diagnoses')
  Future<Diagnosis> clinicalDiagnosisAdd({
    @Path('id') required String id,
    @Body() required AddDiagnosisRequest body,
  });

  /// Remove a diagnosis from a draft visit
  @DELETE('/clinical/visits/{id}/diagnoses/{diagnosisId}')
  Future<void> clinicalDiagnosisRemove({
    @Path('id') required String id,
    @Path('diagnosisId') required String diagnosisId,
    @Query('expectVersion') required int expectVersion,
  });

  /// Change a diagnosis’ certainty, side or status while its visit is a draft
  @PATCH('/clinical/visits/{id}/diagnoses/{diagnosisId}')
  Future<Diagnosis> clinicalDiagnosisChange({
    @Path('id') required String id,
    @Path('diagnosisId') required String diagnosisId,
    @Body() required ChangeDiagnosisRequest body,
  });

  /// Keep when the patient should come again, whether it is booked or not
  @PUT('/clinical/visits/{id}/follow-up')
  Future<PlanFollowUpResult> clinicalFollowUpPlan({
    @Path('id') required String id,
    @Body() required PlanFollowUpRequest body,
  });

  /// Save the changed sections of a draft note, each over the version it was typed on
  @PUT('/clinical/visits/{id}/note')
  Future<SaveNoteResult> clinicalNoteSave({
    @Path('id') required String id,
    @Body() required SaveNoteRequest body,
  });

  /// Begin a prescription of one’s own visit; a repeated command answers the one it began
  @POST('/clinical/visits/{id}/prescriptions')
  Future<Prescription> clinicalPrescriptionAdd({
    @Path('id') required String id,
    @Body() required AddPrescriptionRequest body,
  });

  /// A section of the chart’s last signed visit before one’s own draft (writes one `clinical.visit_viewed` audit row of that visit)
  @GET('/clinical/visits/{id}/previous-section/{linkId}')
  Future<PreviousSection> clinicalPreviousSection({
    @Path('id') required String id,
    @Path('linkId') required String linkId,
  });

  /// What the patient sees of a visit (writes one `clinical.visit_viewed` audit row)
  @GET('/clinical/visits/{id}/release')
  Future<VisitRelease> clinicalVisitRelease({@Path('id') required String id});

  /// The summary prepared from one’s own signed visit: its diagnoses, plan and follow-up; nothing is kept
  @POST('/clinical/visits/{id}/release/draft')
  Future<VisitSummaryDraft> clinicalSummaryDraft({
    @Path('id') required String id,
  });

  /// Send the visit’s summary to the patient, or replace the one sent
  @PUT('/clinical/visits/{id}/release/summary')
  Future<Release> clinicalSummarySend({
    @Path('id') required String id,
    @Body() required SendSummaryRequest body,
  });

  /// Take the sent summary back
  @POST('/clinical/visits/{id}/release/summary/withdraw')
  Future<Release> clinicalSummaryWithdraw({
    @Path('id') required String id,
    @Body() required WithdrawSummaryRequest body,
  });

  /// Send the mouth to the patient, in place of the one they have
  @PUT('/clinical/visits/{id}/release/teeth')
  Future<Release> clinicalTeethSend({
    @Path('id') required String id,
    @Body() required SendTeethRequest body,
  });

  /// The mouth in the patient’s words, from one’s own signed visit (writes one `dental.chart_viewed` audit row)
  @POST('/clinical/visits/{id}/release/teeth/preview')
  Future<TeethCopyPreview> clinicalTeethCopyPreview({
    @Path('id') required String id,
  });

  /// Take the sent mouth back
  @POST('/clinical/visits/{id}/release/teeth/withdraw')
  Future<Release> clinicalTeethWithdraw({
    @Path('id') required String id,
    @Body() required WithdrawSummaryRequest body,
  });

  /// Add a service to one’s own draft visit: a line of its draft invoice, opened if none
  @POST('/clinical/visits/{id}/services')
  Future<VisitService> clinicalServiceAdd({
    @Path('id') required String id,
    @Body() required AddVisitServiceRequest body,
  });

  /// The active services a doctor may add to their visit, with the usual ones named
  @GET('/clinical/visits/{id}/services/choices')
  Future<VisitServiceChoices> clinicalServiceChoices({
    @Path('id') required String id,
  });

  /// Remove a service a doctor added, while its invoice is a draft
  @DELETE('/clinical/visits/{id}/services/{invoiceLineId}')
  Future<void> clinicalServiceRemove({
    @Path('id') required String id,
    @Path('invoiceLineId') required String invoiceLineId,
  });

  /// Sign one’s own visit: its content is locked and its active diagnoses join the problems
  @POST('/clinical/visits/{id}/sign')
  Future<Visit> clinicalVisitSign({
    @Path('id') required String id,
    @Body() required SignVisitRequest body,
  });

  /// Record on the dental chart in a dentist’s draft visit: each command applied or refused
  @POST('/clinical/visits/{id}/teeth')
  Future<WriteTeethResult> clinicalTeethWrite({
    @Path('id') required String id,
    @Body() required WriteTeethRequest body,
  });

  /// Record a set of vitals in a draft visit, opening the appointment’s visit if it has none
  @POST('/clinical/vitals')
  Future<VitalsSaved> clinicalVitalsRecord({
    @Body() required RecordVitalsRequest body,
  });

  /// What the vitals dialog needs: the age band, its ranges, the limits, the last five sets
  @GET('/clinical/vitals/context')
  Future<VitalsContext> clinicalVitalsContext({
    @Query('patientId') required String patientId,
    @Query('visitId') String? visitId,
  });

  /// Correct a set of vitals while its visit is a draft; the replaced values are kept
  @PUT('/clinical/vitals/{id}')
  Future<VitalsSaved> clinicalVitalsCorrect({
    @Path('id') required String id,
    @Body() required CorrectVitalsRequest body,
  });

  /// Shows the open month to its doctor, or stops; the same switch as on the team’s page
  @PUT('/commissions/live/{memberId}')
  Future<LiveStatement> statementLive({
    @Path('memberId') required String memberId,
    @Body() required LiveStatementRequest body,
  });

  /// The doctor’s own approved months, and the open one when it is shown to them
  @GET('/commissions/mine')
  Future<MyStatements> myStatements();

  /// One of the doctor’s own months; 404 for one not approved, or the open one not shown
  @GET('/commissions/mine/{month}')
  Future<Statement> myStatementRead({
    @Path('month') required StatementMonth month,
    @Query('cursor') String? cursor,
  });

  /// Undoes a payment by an opposite one, with its reason
  @POST('/commissions/payouts/{id}/reverse')
  Future<Statement> payoutReverse({
    @Path('id') required String id,
    @Body() required ReversePayoutRequest body,
  });

  /// The doctors’ statements of a month (the last ended one when none is named)
  @GET('/commissions/statements')
  Future<StatementList> statementsList({@Query('month') StatementMonth? month});

  /// The doctors’ statements of ended months that wait for approval, the oldest month first
  @GET('/commissions/statements/waiting')
  Future<WaitingStatements> statementsWaiting();

  /// One doctor’s statement of a month; 404 before they joined and for a month to come
  @GET('/commissions/statements/{memberId}/{month}')
  Future<Statement> statementRead({
    @Path('memberId') required String memberId,
    @Path('month') required StatementMonth month,
    @Query('all') String? all,
    @Query('cursor') String? cursor,
  });

  /// Freezes the statement of an ended month
  @POST('/commissions/statements/{memberId}/{month}/approve')
  Future<Statement> statementApprove({
    @Path('memberId') required String memberId,
    @Path('month') required StatementMonth month,
    @Body() required ApproveStatementRequest body,
  });

  /// Pays the doctor, from the payer’s own open drawer or outside it
  @POST('/commissions/statements/{memberId}/{month}/payouts')
  Future<Statement> payoutCreate({
    @Path('memberId') required String memberId,
    @Path('month') required StatementMonth month,
    @Body() required PayoutRequest body,
  });

  /// What a payment would be now, at today’s give rate
  @POST('/commissions/statements/{memberId}/{month}/payouts/preview')
  Future<PayoutPreview> payoutPreview({
    @Path('memberId') required String memberId,
    @Path('month') required StatementMonth month,
    @Body() required PayoutPreviewRequest body,
  });

  /// What the patient reads, in a session locked for them (audited)
  @GET('/consent-page')
  Future<ConsentPage> consentPage();

  /// «لا أريد التوقيع الآن»; the session stays locked
  @POST('/consent-page/leave')
  Future<void> consentPageLeave();

  /// The member takes the device back with their password
  @POST('/consent-page/return')
  Future<DeviceReturned> consentPageReturn({
    @Body() required ReturnDeviceRequest body,
  });

  /// The signature: issues the numbered document
  @POST('/consent-page/sign')
  Future<ConsentSigned> consentPageSign({
    @Body() required SignConsentRequest body,
  });

  /// Register this reception device (or bind one registered before) to the session
  @POST('/devices')
  Future<DeviceRef> devicesRegister({
    @Body() required RegisterDeviceRequest body,
  });

  /// The bytes of the file a link was made for
  @GET('/files/content/{token}')
  @DioResponseType(ResponseType.stream)
  Stream<String> fileContent({@Path('token') required String token});

  /// Start an upload: its type, size, hash and name before any byte
  @POST('/files/uploads')
  Future<Upload> fileUploadStart({@Body() required StartUploadRequest body});

  /// Give an upload up; a file already in use stays
  @DELETE('/files/uploads/{uploadId}')
  Future<void> fileUploadCancel({@Path('uploadId') required String uploadId});

  /// Where to go on from after a cut
  @GET('/files/uploads/{uploadId}')
  Future<Upload> fileUploadStatus({@Path('uploadId') required String uploadId});

  /// Send the chunk that starts at `offset`
  @PUT('/files/uploads/{uploadId}/chunks/{offset}')
  Future<UploadOffset> fileUploadChunk({
    @Path('uploadId') required String uploadId,
    @Path('offset') required int offset,
    @Body() required File body,
  });

  /// Check the whole file and store it; again, the same answer
  @POST('/files/uploads/{uploadId}/commit')
  Future<UploadedFile> fileUploadCommit({
    @Path('uploadId') required String uploadId,
  });

  /// Liveness probe
  @GET('/health/live')
  Future<HealthStatus> healthLive();

  /// Readiness probe
  @GET('/health/ready')
  Future<HealthStatus> healthReady();

  /// The signed-in member’s home: the day’s figures and what waits for them, as counts
  @GET('/home')
  Future<Home> homeRead({
    @Query('branchId') String? branchId,
    @Header('x-shifa-background') String? xShifaBackground,
  });

  /// Accept an invitation as the signed-in person it was sent to
  @POST('/invitations/accept')
  Future<void> invitationAccept({@Body() required InvitationRequest body});

  /// Decline an invitation as the signed-in person it was sent to
  @POST('/invitations/decline')
  Future<void> invitationDecline({@Body() required InvitationRequest body});

  /// The clinic, name, roles and scope of an invitation
  @POST('/invitations/view')
  Future<InvitationView> invitationView({
    @Body() required InvitationRequest body,
  });

  /// The signed-in person’s own profile
  @GET('/me')
  Future<MyProfile> meProfile();

  /// The active announcements for this clinic the person has not hidden
  @GET('/me/announcements')
  Future<MyAnnouncements> myAnnouncements();

  /// Hide this version of an announcement for the person, on every device and clinic
  @POST('/me/announcements/{id}/dismiss')
  Future<void> dismissMyAnnouncement({
    @Path('id') required String id,
    @Body() required DismissAnnouncementRequest body,
  });

  /// The signed-in person’s clinics and pending invitations (clinic chooser)
  @GET('/me/clinics')
  Future<MyClinics> meClinics();

  /// The member’s favourites bar in the active clinic; the usual ones until they choose
  @GET('/me/dental-favourites')
  Future<DentalFavourites> meDentalFavourites();

  /// Replace the favourites bar
  @PUT('/me/dental-favourites')
  Future<DentalFavourites> meDentalFavouritesPut({
    @Body() required DentalFavouritesInput body,
  });

  /// The key of what this member’s browser keeps until the server takes it (ADR-0057)
  @GET('/me/device-key')
  Future<DeviceKey> meDeviceKey();

  /// Keep a free-text diagnosis among one’s favourites in this clinic (the same text once)
  @POST('/me/diagnosis-favourites')
  Future<FavouriteDiagnosis> meDiagnosisFavouriteAddText({
    @Body() required AddFavouriteTextRequest body,
  });

  /// Take a diagnosis off one’s favourites, by its code or a free-text one’s id
  @DELETE('/me/diagnosis-favourites/{code}')
  Future<void> meDiagnosisFavouriteRemove({
    @Path('code') required dynamic code,
  });

  /// Keep a list diagnosis among one’s favourites in this clinic
  @PUT('/me/diagnosis-favourites/{code}')
  Future<void> meDiagnosisFavouriteAdd({@Path('code') required String code});

  /// The member’s favourite drugs in the active clinic, with their usual doses
  @GET('/me/favourite-drugs')
  Future<FavouriteDrugs> meFavouriteDrugs();

  /// Unstar a drug
  @DELETE('/me/favourite-drugs/{source}/{drugId}')
  Future<void> meFavouriteDrugRemove({
    @Path('source') required DrugSource source,
    @Path('drugId') required String drugId,
  });

  /// Star a drug, or change the dose kept with it
  @PUT('/me/favourite-drugs/{source}/{drugId}')
  Future<void> meFavouriteDrugPut({
    @Path('source') required DrugSource source,
    @Path('drugId') required String drugId,
    @Body() required FavouriteDrugRequest body,
  });

  /// Join a clinic that invited the signed-in person’s verified phone
  @POST('/me/invitations/{id}/accept')
  Future<MyClinics> myInvitationAccept({@Path('id') required String id});

  /// Decline a clinic’s invitation of the signed-in person’s verified phone
  @POST('/me/invitations/{id}/decline')
  Future<MyClinics> myInvitationDecline({@Path('id') required String id});

  /// The member’s notices of the last 30 days, newest first
  @GET('/me/notices')
  Future<NoticeList> meNotices({@Query('cursor') String? cursor});

  /// How many notices the member has not read
  @GET('/me/notices/count')
  Future<NoticeCount> meNoticesCount({
    @Header('x-shifa-background') String? xShifaBackground,
  });

  /// Mark notices read
  @POST('/me/notices/read')
  Future<NoticeCount> meNoticesRead({@Body() required ReadNotices body});

  /// Prove the signed-in person’s own phone
  @POST('/me/phone/verification')
  Future<PhoneProof> myPhoneVerify();

  /// How the proof of the signed-in person’s phone stands
  @GET('/me/phone/verification/{id}')
  Future<PhoneProof> myPhoneVerification({@Path('id') required String id});

  /// One’s own phrases and the platform’s, by section of a note template
  @GET('/me/phrases')
  Future<PhraseBook> mePhrases({@Query('template') required String template});

  /// Keep a phrase in a section, last in one’s order
  @POST('/me/phrases')
  Future<DoctorPhrase> mePhraseAdd({@Body() required AddPhraseRequest body});

  /// Put a section’s phrases in one’s own order
  @PUT('/me/phrases/order')
  Future<void> mePhrasesOrder({@Body() required OrderPhrasesRequest body});

  /// Show a platform phrase again
  @DELETE('/me/phrases/platform/{phraseId}/hidden')
  Future<void> mePlatformPhraseShow({
    @Path('phraseId') required String phraseId,
  });

  /// Hide a platform phrase from one’s own suggestions
  @PUT('/me/phrases/platform/{phraseId}/hidden')
  Future<void> mePlatformPhraseHide({
    @Path('phraseId') required String phraseId,
  });

  /// Delete one’s phrase; it can be restored for ten seconds
  @DELETE('/me/phrases/{id}')
  Future<void> mePhraseRemove({@Path('id') required String id});

  /// Change one’s phrase or move it to another section; notes written with it stay
  @PATCH('/me/phrases/{id}')
  Future<DoctorPhrase> mePhraseChange({
    @Path('id') required String id,
    @Body() required ChangePhraseRequest body,
  });

  /// Undo a phrase’s deletion, back in its place
  @POST('/me/phrases/{id}/restore')
  Future<DoctorPhrase> mePhraseRestore({@Path('id') required String id});

  /// Count one use of one’s phrase (once per command)
  @POST('/me/phrases/{id}/used')
  Future<void> mePhraseUsed({
    @Path('id') required String id,
    @Body() required UsedPhraseRequest body,
  });

  /// The doctor’s own prescription templates in the active clinic
  @GET('/me/prescription-templates')
  Future<MyRxTemplates> meRxTemplates();

  /// «احفظها قالبًا»: keep lines under a name; also a copy of one of Shifa’s templates
  @POST('/me/prescription-templates')
  Future<MyRxTemplate> meRxTemplateAdd({
    @Body() required AddRxTemplateRequest body,
  });

  /// Delete one’s template
  @DELETE('/me/prescription-templates/{id}')
  Future<void> meRxTemplateRemove({
    @Path('id') required String id,
    @Query('expectVersion') required int expectVersion,
  });

  /// Change one’s template: its name and lines
  @PUT('/me/prescription-templates/{id}')
  Future<MyRxTemplate> meRxTemplateChange({
    @Path('id') required String id,
    @Body() required ChangeRxTemplateRequest body,
  });

  /// What the signed-in doctor is printed as in the active clinic
  @GET('/me/print-profile')
  Future<PrintProfile> mePrintProfile();

  /// Save one’s title, specialty, number, pictures and default way of signing
  @PUT('/me/print-profile')
  Future<PrintProfile> mePrintProfileSave({
    @Body() required SavePrintProfileRequest body,
  });

  /// Remove one’s signature or stamp at once; without a signature one signs by hand
  @DELETE('/me/print-profile/images/{kind}')
  Future<PrintProfile> mePrintImageRemove({
    @Path('kind') required SigningImageKind kind,
    @Query('expectVersion') required int expectVersion,
  });

  /// One’s own signature or stamp as it is printed
  @GET('/me/print-profile/images/{kind}')
  @DioResponseType(ResponseType.stream)
  Stream<String> mePrintImage({@Path('kind') required SigningImageKind kind});

  /// The signed-in doctor’s text, photo and where they appear to patients
  @GET('/me/public-profile')
  Future<DoctorPublicProfile> myPublicProfile();

  /// Show me to patients in this clinic, or hide me there
  @PUT('/me/public-profile/clinics/{clinicId}')
  Future<DoctorPublicProfile> myPublicProfileAgree({
    @Path('clinicId') required String clinicId,
    @Body() required AgreeToShowRequest body,
  });

  /// Remove one’s photo everywhere
  @DELETE('/me/public-profile/photo')
  Future<DoctorPublicProfile> myPublicProfilePhotoRemove({
    @Query('commandId') required String commandId,
    @Query('expectVersion') required int expectVersion,
  });

  /// Save one’s photo: the square the page cropped, without its place or camera
  @PUT('/me/public-profile/photo')
  Future<DoctorPublicProfile> myPublicProfilePhoto({
    @Query('commandId') required String commandId,
    @Query('expectVersion') required int expectVersion,
    @Body() required File body,
  });

  /// Save one’s text for every clinic
  @PUT('/me/public-profile/text')
  Future<DoctorPublicProfile> myPublicProfileText({
    @Body() required SaveProfileTextRequest body,
  });

  /// To whom the doctor last addressed reports of a kind (of a sick leave: the employers)
  @GET('/me/report-addressees')
  Future<ReportAddressees> meReportAddressees({
    @Query('kind') required ReportKind kind,
  });

  /// Switch the session to one of the person’s clinics and branches
  @POST('/me/switch')
  Future<ActiveClinic> meSwitch({@Body() required SwitchRequest body});

  /// The signed-in doctor’s own verification
  @GET('/me/verification')
  Future<VerificationState> myVerification();

  /// Start sending one paper; it takes the place of the one of its kind not sent yet
  @POST('/me/verification/papers')
  Future<Upload> myVerificationPaperStart({
    @Body() required StartPaperRequest body,
  });

  /// Send the chunk that starts at `offset`
  @PUT('/me/verification/papers/{paperId}/chunks/{offset}')
  Future<UploadOffset> myVerificationPaperChunk({
    @Path('paperId') required String paperId,
    @Path('offset') required int offset,
    @Body() required File body,
  });

  /// Check the whole paper and keep it; again, the same answer
  @POST('/me/verification/papers/{paperId}/commit')
  Future<VerificationState> myVerificationPaperCommit({
    @Path('paperId') required String paperId,
  });

  /// Send the request, one returned paper again, a new licence or a change
  @POST('/me/verification/submit')
  Future<VerificationState> myVerificationSubmit({
    @Body() required SubmitVerificationRequest body,
  });

  /// The events patients hear of, and which are on
  @GET('/messaging/events')
  Future<MessagingEvents> messagingEvents();

  /// Switch an event on or off; off drops what waits
  @PUT('/messaging/events/{event}')
  Future<MessagingEvents> messagingEventSwitch({
    @Path('event') required ClinicEvent event,
    @Body() required SwitchMessagingEvent body,
  });

  /// An event’s wordings, their placeholders and a sample
  @GET('/messaging/events/{event}/wordings')
  Future<MessageWordings> messagingWordings({
    @Path('event') required ClinicEvent event,
  });

  /// Save an event’s wordings
  @PUT('/messaging/events/{event}/wordings')
  Future<MessageWordings> messagingWordingsSave({
    @Path('event') required ClinicEvent event,
    @Body() required SaveMessageWordings body,
  });

  /// Bring Shifa’s own wordings of an event back
  @POST('/messaging/events/{event}/wordings/restore')
  Future<MessageWordings> messagingWordingsRestore({
    @Path('event') required ClinicEvent event,
    @Body() required RestoreMessageWordings body,
  });

  /// The branch’s follow-ups that nobody booked, the earliest date first
  @GET('/messaging/follow-ups')
  Future<FollowUpList> messagingFollowUps({
    @Query('branchId') required String branchId,
    @Query('cursor') String? cursor,
  });

  /// Remind the patients of these follow-ups
  @POST('/messaging/follow-ups/remind')
  Future<FollowUpsReminded> messagingFollowUpsRemind({
    @Body() required RemindFollowUps body,
  });

  /// A message’s text, rebuilt from the wording it was sent with
  @GET('/messaging/messages/{id}/text')
  Future<MessageText> messagingText({@Path('id') required String id});

  /// What a patient writes to turn the clinic’s messages on: poster, card and QR
  @GET('/messaging/opt-in')
  Future<OptInPoster> messagingOptIn();

  /// The branch’s open replies, the soonest appointment first
  @GET('/messaging/replies')
  Future<ReplyList> messagingReplies({
    @Query('branchId') required String branchId,
  });

  /// Keep the appointment whose patient asked to cancel; no message goes
  @POST('/messaging/replies/{id}/keep')
  Future<Reply> messagingReplyKeep({
    @Path('id') required String id,
    @Body() required TaskCommand body,
  });

  /// An unclear or late reply was seen; nothing changes
  @POST('/messaging/replies/{id}/seen')
  Future<Reply> messagingReplySeen({
    @Path('id') required String id,
    @Body() required TaskCommand body,
  });

  /// The branch’s messages that wait for a member, soonest first
  @GET('/messaging/tasks')
  Future<TaskList> messagingTasks({
    @Query('branchId') required String branchId,
    @Query('cursor') String? cursor,
    @Query('filter') TaskFilter? filter,
  });

  /// How many messages of the branch wait for a member
  @GET('/messaging/tasks/count')
  Future<TaskCount> messagingTasksCount({
    @Query('branchId') required String branchId,
    @Header('x-shifa-background') String? xShifaBackground,
  });

  /// The message is not sent
  @POST('/messaging/tasks/{id}/dismiss')
  Future<Task> messagingTaskDismiss({
    @Path('id') required String id,
    @Body() required TaskCommand body,
  });

  /// A member sent it from their WhatsApp, or called
  @POST('/messaging/tasks/{id}/done')
  Future<Task> messagingTaskDone({
    @Path('id') required String id,
    @Body() required FinishTask body,
  });

  /// Undo: the task waits again
  @POST('/messaging/tasks/{id}/reopen')
  Future<Task> messagingTaskReopen({
    @Path('id') required String id,
    @Body() required TaskCommand body,
  });

  /// Give a task back: it was not sent
  @DELETE('/messaging/tasks/{id}/taken')
  Future<Task> messagingTaskRelease({@Path('id') required String id});

  /// Take a task before opening WhatsApp, or take it over
  @PUT('/messaging/tasks/{id}/taken')
  Future<Task> messagingTaskTake({
    @Path('id') required String id,
    @Body() required TakeTask body,
  });

  /// Unlink the clinic’s number
  @DELETE('/messaging/whatsapp')
  Future<WhatsAppUnlinked> whatsappUnlink({
    @Body() required WhatsAppVersion body,
  });

  /// The clinic’s WhatsApp: its state, last contact and opt-ins (owner)
  @GET('/messaging/whatsapp')
  Future<WhatsAppState> whatsappState();

  /// Stop a link that was not finished
  @DELETE('/messaging/whatsapp/link')
  Future<WhatsAppState> whatsappStopLinking({
    @Body() required WhatsAppVersion body,
  });

  /// Accept the risk and start linking the clinic’s number, or another in its place
  @POST('/messaging/whatsapp/link')
  Future<WhatsAppState> whatsappLink({@Body() required LinkWhatsApp body});

  /// The QR to scan with the clinic’s phone (owner, never support; never stored)
  @GET('/messaging/whatsapp/qr')
  Future<WhatsAppQr> whatsappQr();

  /// Resume sending after WhatsApp’s warning, once 24 hours passed
  @POST('/messaging/whatsapp/resume')
  Future<WhatsAppState> whatsappResume({@Body() required ResumeWhatsApp body});

  /// The risk text an owner accepts before linking a number
  @GET('/messaging/whatsapp/risk')
  Future<WhatsAppRisk> whatsappRisk();

  /// Try a real message on the owner’s own phone
  @POST('/messaging/whatsapp/test')
  Future<WhatsAppTest> whatsappTestStart({@Body() required TestWhatsApp body});

  /// How the owner’s trial message stands
  @GET('/messaging/whatsapp/test/{id}')
  Future<WhatsAppTest> whatsappTestRead({@Path('id') required String id});

  /// The branch’s changes of today since a cursor, in commit order
  @GET('/offline/changes')
  Future<OfflineChanges> offlineChanges({
    @Query('branchId') required String branchId,
    @Query('since') required OfflineCursor since,
  });

  /// Upload the changes a reception device made offline, in order; each one’s result
  @POST('/offline/commands')
  Future<OfflineCommandsResult> offlineCommands({
    @Body() required OfflineCommandsRequest body,
  });

  /// The branch’s today for a reception device, with the cursor of its changes
  @GET('/offline/snapshot')
  Future<OfflineSnapshot> offlineSnapshot({
    @Query('branchId') required String branchId,
  });

  /// What deleting the account would meet
  @GET('/patient/account/deletion')
  Future<DeletionPlan> patientDeletionPlan();

  /// Delete the account in 14 days; every session ends now
  @POST('/patient/account/deletion')
  Future<AccountDeletion> patientAccountDelete({
    @Body() required DeleteAccountRequest body,
  });

  /// Prove the account’s own number again, for the deletion alone
  @POST('/patient/account/deletion/proof')
  Future<PhoneProof> patientDeletionProof({
    @Body() required DeletionProofRequest body,
  });

  /// How that proof stands
  @GET('/patient/account/deletion/proof/{id}')
  Future<DeletionProof> patientDeletionProofRead({
    @Path('id') required String id,
  });

  /// Prove it at reception, which is not told what for
  @POST('/patient/account/deletion/proof/{id}/claim')
  Future<ReceptionCode> patientDeletionProofClaim({
    @Path('id') required String id,
  });

  /// Ask for the account another number of mine opened; the answer never says if there is one
  @POST('/patient/account/recovery')
  Future<AccountRecovery> patientRecoveryStart({
    @Body() required AccountRecoveryRequest body,
  });

  /// How it stands; the first read after reception agreed opens the older account
  @GET('/patient/account/recovery/{id}')
  Future<AccountRecoveryRead> patientRecoveryRead({
    @Path('id') required String id,
  });

  /// Keep an account that is being deleted; what was cancelled stays cancelled
  @POST('/patient/account/restore')
  Future<PatientSession> patientAccountRestore({
    @Body() required PatientCommand body,
  });

  /// What this account booked, in one clinic or in all
  @GET('/patient/appointments')
  Future<MyAppointmentList> patientAppointments({
    @Query('address') String? address,
    @Query('cursor') String? cursor,
    @Query('personId') String? personId,
  });

  /// One appointment of this account
  @GET('/patient/appointments/{id}')
  Future<MyAppointmentDetail> patientAppointment({
    @Path('id') required String id,
  });

  /// When to be told that my turn is near, and when to leave
  @PUT('/patient/appointments/{id}/alerts')
  Future<MyTurn> patientTurnAlerts({
    @Path('id') required String id,
    @Body() required SaveTurnAlerts body,
  });

  /// Cancel until the deadline; a number until its check-in; a request while it waits
  @POST('/patient/appointments/{id}/cancel')
  Future<MyAppointment> patientAppointmentCancel({
    @Path('id') required String id,
    @Body() required CancelMyAppointmentRequest body,
  });

  /// «تأكيد»: the patient comes; a time they have not seen is never confirmed
  @POST('/patient/appointments/{id}/confirm')
  Future<MyAppointment> patientAppointmentConfirm({
    @Path('id') required String id,
    @Body() required ConfirmMyAppointment body,
  });

  /// Withdraw a move that waits for the clinic; the appointment keeps its time
  @DELETE('/patient/appointments/{id}/move')
  Future<MyAppointment> patientMoveWithdraw({@Path('id') required String id});

  /// Move to another free time, at once or as a request while the old time stays
  @POST('/patient/appointments/{id}/move')
  Future<MyAppointment> patientAppointmentMove({
    @Path('id') required String id,
    @Body() required MoveMyAppointmentRequest body,
  });

  /// The turn on the day
  @GET('/patient/appointments/{id}/turn')
  Future<MyTurn> patientAppointmentTurn({@Path('id') required String id});

  /// Book what is held; the same id again answers the same booking
  @POST('/patient/bookings')
  Future<BookedAppointment> patientBookingCreate({
    @Body() required ConfirmBookingRequest body,
  });

  /// What is about to be booked; nothing is written
  @POST('/patient/bookings/review')
  Future<BookingReview> patientBookingReview({
    @Body() required ReviewBookingRequest body,
  });

  /// Charts whose first or second phone is the proven one: a given name and a clinic
  @GET('/patient/charts/found')
  Future<FoundChartList> patientChartsFound();

  /// Link a chart to a person by the birth year; the file opens only where it may
  @POST('/patient/charts/found/{id}/link')
  Future<ChartLink> patientChartLink({
    @Path('id') required String id,
    @Body() required LinkFoundChart body,
  });

  /// «سجّل وصولي»: by the code of the day on the branch’s waiting-room screen
  @POST('/patient/check-in')
  Future<CheckInResult> patientCheckIn({@Body() required CheckInRequest body});

  /// Agree to the privacy text in force
  @PUT('/patient/consent')
  Future<PatientSession> patientConsentSave({
    @Body() required PatientConsent body,
  });

  /// Who sees my file, since when and how I agreed
  @GET('/patient/consents')
  Future<FileViewerList> patientFileViewers();

  /// A code that lets one relative see my file; a new one ends the one before
  @POST('/patient/consents/codes')
  Future<ConsentCode> patientConsentCodeGive({
    @Body() required ConsentCodeRequest body,
  });

  /// End the code that waits, if there is one
  @DELETE('/patient/consents/codes/current')
  Future<void> patientConsentCodeEnd();

  /// End it from the other account’s next request on; that account is told nothing
  @POST('/patient/consents/{id}/end')
  Future<FileViewerList> patientConsentEnd({
    @Path('id') required String id,
    @Body() required ConsentCodeRequest body,
  });

  /// The phones and browsers this account is open on
  @GET('/patient/devices')
  Future<MyDeviceList> patientDevices();

  /// What this phone allows, and where push reaches it
  @PUT('/patient/devices/current')
  Future<ThisDevice> patientDeviceSave({@Body() required SaveDevice body});

  /// «جرّب إشعارًا»: one test notification to this phone
  @POST('/patient/devices/current/test')
  Future<TestPush> patientDeviceTest();

  /// Which notifications reached this phone; an unknown id is passed over
  @POST('/patient/devices/receipts')
  Future<void> patientPushReceipts({@Body() required PushReceipts body});

  /// End a device: its next request answers 401 `session_ended`
  @DELETE('/patient/devices/{id}')
  Future<MyDeviceList> patientDeviceEnd({@Path('id') required String id});

  /// The doctors this account keeps, newest first
  @GET('/patient/favourites')
  Future<FavouriteList> patientFavourites();

  /// Keep it no longer; one that is not kept answers the same
  @DELETE('/patient/favourites/{address}/{doctorSlug}')
  Future<FavouriteList> patientFavouriteRemove({
    @Path('address') required String address,
    @Path('doctorSlug') required String doctorSlug,
  });

  /// Keep a doctor
  @PUT('/patient/favourites/{address}/{doctorSlug}')
  Future<FavouriteList> patientFavouriteAdd({
    @Path('address') required String address,
    @Path('doctorSlug') required String doctorSlug,
  });

  /// Today’s turns, what is next and what is new, over every clinic
  @GET('/patient/home')
  Future<PatientHome> patientHome();

  /// Every message to this account in the last 12 months, newest first
  @GET('/patient/inbox')
  Future<InboxList> patientInbox({@Query('cursor') String? cursor});

  /// Mark lines read, or all of them; an unknown id is passed over
  @POST('/patient/inbox/read')
  Future<InboxUnread> patientInboxRead({@Body() required ReadInbox body});

  /// End a link; the clinic keeps its chart. 204 also for one already ended
  @DELETE('/patient/links/{id}')
  Future<void> patientLinkEnd({@Path('id') required String id});

  /// The papers clinics released, of everybody whose file is open or of one person
  @GET('/patient/papers')
  Future<PaperList> patientPapers({
    @Query('cursor') String? cursor,
    @Query('personId') String? personId,
  });

  /// One paper (audited)
  @GET('/patient/papers/{id}')
  Future<PaperDetail> patientPaper({@Path('id') required String id});

  /// What the patient accepts, refuses or has not decided of a plan (audited)
  @POST('/patient/papers/{id}/answers')
  Future<PaperAnswered> patientPaperAnswer({
    @Path('id') required String id,
    @Body() required AnswerPaperRequest body,
  });

  /// The stored file, or the marked copy of a cancelled paper; marks it opened (audited)
  @GET('/patient/papers/{id}/file')
  @DioResponseType(ResponseType.stream)
  Stream<String> patientPaperFile({@Path('id') required String id});

  /// The people this account books for, with their linked charts
  @GET('/patient/persons')
  Future<PersonList> patientPersons();

  /// Add a family member; the same command adds nobody twice
  @POST('/patient/persons')
  Future<AccountPerson> patientPersonAdd({
    @Body() required AddAccountPerson body,
  });

  /// Who the holder is; another name, sex or birth year later closes the files opened by it
  @PUT('/patient/persons/self')
  Future<AccountPerson> patientSelfSave({
    @Body() required SaveSelfRequest body,
  });

  /// Remove a family member: links and health answers go, the clinics’ appointments stay
  @DELETE('/patient/persons/{id}')
  Future<void> patientPersonRemove({@Path('id') required String id});

  /// Correct a family member; a file the new year or sex no longer agrees with closes
  @PATCH('/patient/persons/{id}')
  Future<AccountPerson> patientPersonChange({
    @Path('id') required String id,
    @Body() required ChangeAccountPerson body,
  });

  /// Type the code an adult read out: their own charts link to this person and open
  @POST('/patient/persons/{id}/consent')
  Future<AccountPerson> patientConsentCodeType({
    @Path('id') required String id,
    @Body() required TypeConsentCode body,
  });

  /// What is said of a person’s health, and which clinics see it
  @GET('/patient/persons/{id}/health')
  Future<PersonHealth> patientHealth({@Path('id') required String id});

  /// Save the answers; clinics that see them get what is new
  @PUT('/patient/persons/{id}/health')
  Future<PersonHealth> patientHealthSave({
    @Path('id') required String id,
    @Body() required SaveHealth body,
  });

  /// Show the answers to a clinic, or stop; what it has stays with it
  @PUT('/patient/persons/{id}/health/sharing')
  Future<PersonHealth> patientHealthSharing({
    @Path('id') required String id,
    @Body() required SaveHealthSharing body,
  });

  /// Which roles opened the person’s file in the last 12 months, by clinic and day
  @GET('/patient/persons/{id}/openings')
  Future<FileOpeningList> patientOpenings({
    @Path('id') required String id,
    @Query('cursor') String? cursor,
  });

  /// Prove a new number of the holder’s
  @POST('/patient/phone-change')
  Future<PhoneProof> patientPhoneChange({
    @Body() required PhoneChangeRequest body,
  });

  /// How the proof stands; the first read after it moves the account to the number
  @GET('/patient/phone-change/{id}')
  Future<PhoneChange> patientPhoneChangeRead({@Path('id') required String id});

  /// Take the proven number from the other account, which loses it
  @POST('/patient/phone-change/{id}/take')
  Future<PhoneChange> patientPhoneChangeTake({
    @Path('id') required String id,
    @Body() required PatientCommand body,
  });

  /// A short-lived connection token for the live turns of today
  @GET('/patient/realtime-token')
  Future<PatientRealtimeToken> patientRealtimeToken();

  /// Sign out: the device forgets the account and any proof still open
  @DELETE('/patient/session')
  Future<void> patientSessionEnd();

  /// The account open on this device
  @GET('/patient/session')
  Future<PatientSession> patientSessionRead();

  /// Prove the account’s own number from a phone that a clinic alone confirmed (ADR-0069)
  @POST('/patient/session/proof')
  Future<PhoneProof> patientSessionProof();

  /// How that proof stands; the first read after it opens the whole account to this session
  @GET('/patient/session/proof/{id}')
  Future<SessionProof> patientSessionProofRead({
    @Path('id') required String id,
  });

  /// A code to send from the phone; one answer for every number
  @POST('/patient/sign-in')
  Future<PhoneProof> patientSignInStart({
    @Body() required PatientSignInRequest body,
  });

  /// How the proof stands; the first read after it opens the account on this device
  @GET('/patient/sign-in/{id}')
  Future<PatientSignIn> patientSignInRead({@Path('id') required String id});

  /// Open an account that exists by its holder’s birth year, or start an empty one
  @POST('/patient/sign-in/{id}/birth-year')
  Future<PatientSignIn> patientSignInBirthYear({
    @Path('id') required String id,
    @Body() required SignInBirthYear body,
  });

  /// A code reception confirms the phone with, where no message arrives
  @POST('/patient/sign-in/{id}/claim')
  Future<ReceptionCode> patientSignInClaim({@Path('id') required String id});

  /// After three wrong birth years: a code reception answers from an identity paper
  @POST('/patient/sign-in/{id}/identity-claim')
  Future<ReceptionCode> patientSignInIdentityClaim({
    @Path('id') required String id,
  });

  /// Register a chart; the same id and body again returns the stored chart
  @POST('/patients')
  Future<PatientChart> patientsCreate({
    @Body() required CreatePatientRequest body,
  });

  /// How many active and archived charts the clinic holds
  @GET('/patients/count')
  Future<PatientCount> patientsCount();

  /// The clinic’s doctors, to pick as treating doctors
  @GET('/patients/doctors')
  Future<PatientDoctors> patientsDoctors();

  /// Charts that may be the patient being registered
  @POST('/patients/duplicates')
  Future<DuplicateCandidates> patientsDuplicates({
    @Body() required DuplicateCheckRequest body,
  });

  /// The family on a contact phone
  @POST('/patients/family')
  Future<PatientFamily> patientsFamily({
    @Body() required PatientFamilyRequest body,
  });

  /// The clinic’s fields this member may view, for the registration form
  @GET('/patients/fields')
  Future<PatientFormFields> patientFieldsForm();

  /// Adds a field to the clinic’s charts
  @POST('/patients/fields')
  Future<PatientFieldDefinition> patientFieldsCreate({
    @Body() required CreatePatientFieldRequest body,
  });

  /// The clinic’s field definitions with the limits (owner)
  @GET('/patients/fields/definitions')
  Future<PatientFieldDefinitions> patientFieldsDefinitions();

  /// Orders the fields within their sections
  @PUT('/patients/fields/order')
  Future<PatientFieldDefinitions> patientFieldsOrder({
    @Body() required PatientFieldOrderRequest body,
  });

  /// Edits a field (its type is fixed)
  @PATCH('/patients/fields/{key}')
  Future<PatientFieldDefinition> patientFieldsUpdate({
    @Path('key') required PatientFieldKey key,
    @Body() required UpdatePatientFieldRequest body,
  });

  /// Archives a field: hidden, not required, purged with its values after 30 days
  @POST('/patients/fields/{key}/archive')
  Future<PatientFieldDefinition> patientFieldsArchive({
    @Path('key') required PatientFieldKey key,
  });

  /// Restores a field archived within 30 days
  @POST('/patients/fields/{key}/restore')
  Future<PatientFieldDefinition> patientFieldsRestore({
    @Path('key') required PatientFieldKey key,
  });

  /// What the identity paper says; the answer is only whether it agrees (audited)
  @POST('/patients/identity-claims/{id}/confirm')
  Future<IdentityMatch> patientIdentityConfirm({
    @Path('id') required String id,
    @Body() required ConfirmIdentity body,
  });

  /// What “my patients only” covers: numbers of doctors and charts
  @GET('/patients/my-patients/impact')
  Future<MyPatientsImpact> patientsMyPatientsImpact();

  /// The phone behind a claim code and its charts in this clinic (audited)
  @POST('/patients/phone-claims/find')
  Future<PhoneClaim> phoneClaimFind({@Body() required PhoneClaimFind body});

  /// Confirm that the person holding the claimed phone is present
  @POST('/patients/phone-claims/{id}/confirm')
  Future<PhoneClaimVerified> phoneClaimConfirm({
    @Path('id') required String id,
    @Body() required PhoneClaimConfirm body,
  });

  /// The charts this member opened last (at most 8; writes no read row)
  @GET('/patients/recent')
  Future<RecentPatients> patientsRecent();

  /// Find charts by name, phone, file number or previous file number
  @POST('/patients/search')
  Future<PatientSearchResults> patientsSearch({
    @Body() required PatientSearchRequest body,
  });

  /// A chart’s summary; writes one patient.chart_viewed audit row
  @GET('/patients/{id}')
  Future<PatientChart> patientsGet({@Path('id') required String id});

  /// Edit a chart’s identity
  @PATCH('/patients/{id}')
  Future<PatientChart> patientsUpdate({
    @Path('id') required String id,
    @Body() required UpdatePatientRequest body,
  });

  /// The accounts of the app linked to a chart
  @GET('/patients/{id}/app-links')
  Future<AppLinks> patientAppLinks({@Path('id') required String id});

  /// Link after three failed tries, once reception saw the identity paper (audited)
  @POST('/patients/{id}/app-links')
  Future<AppLinks> patientAppLinkAttempt({
    @Path('id') required String id,
    @Body() required LinkAppAttempt body,
  });

  /// The adult is here and agrees: the file of this clinic opens (audited)
  @POST('/patients/{id}/app-links/{linkId}/consent')
  Future<AppLinks> patientAppLinkConsent({
    @Path('id') required String id,
    @Path('linkId') required String linkId,
    @Body() required RecordAppConsent body,
  });

  /// End the link with a reason the other account is not told (audited)
  @POST('/patients/{id}/app-links/{linkId}/end')
  Future<AppLinks> patientAppLinkEnd({
    @Path('id') required String id,
    @Path('linkId') required String linkId,
    @Body() required EndAppLink body,
  });

  /// Close the file to this account; the appointments stay (audited)
  @POST('/patients/{id}/app-links/{linkId}/stop-file')
  Future<AppLinks> patientAppLinkStopFile({
    @Path('id') required String id,
    @Path('linkId') required String linkId,
    @Body() required StopAppFile body,
  });

  /// The chart’s appointments card (writes no chart read)
  @GET('/patients/{id}/appointments')
  Future<PatientAppointmentsCard> patientsAppointments({
    @Path('id') required String id,
  });

  /// Every appointment of the chart, newest first, 25 a page
  @GET('/patients/{id}/appointments/history')
  Future<PatientAppointmentsHistory> patientsAppointmentsHistory({
    @Path('id') required String id,
    @Query('page') int? page = 1,
  });

  /// Archive a chart (never deleted)
  @POST('/patients/{id}/archive')
  Future<PatientChart> patientsArchive({
    @Path('id') required String id,
    @Body() required PatientStateChangeRequest body,
  });

  /// Merge another chart into this one; cannot be undone
  @POST('/patients/{id}/merge')
  Future<PatientMergeResult> patientsMerge({
    @Path('id') required String id,
    @Body() required PatientMergeRequest body,
  });

  /// Compare two charts before merging them
  @GET('/patients/{id}/merge-preview')
  Future<PatientMergePreview> patientsMergePreview({
    @Path('id') required String id,
    @Query('other') required String other,
    @Query('keep') String? keep,
  });

  /// A chart’s messages, newest first, and whether its phone turned them on
  @GET('/patients/{id}/messages')
  Future<MessageHistory> patientsMessages({
    @Path('id') required String id,
    @Query('cursor') String? cursor,
  });

  /// Stop or allow online booking for a chart
  @PUT('/patients/{id}/online-booking')
  Future<PatientChart> patientsOnlineBooking({
    @Path('id') required String id,
    @Body() required SetOnlineBooking body,
  });

  /// Who opened this chart, newest first, by page (writes no read row)
  @GET('/patients/{id}/reads')
  Future<ChartReadPage> patientsReads({
    @Path('id') required String id,
    @Query('page') int? page,
    @Query('pageSize') int? pageSize,
    @Query('support') ChartReadsFilter? support,
  });

  /// Restore an archived chart
  @POST('/patients/{id}/restore')
  Future<PatientChart> patientsRestore({
    @Path('id') required String id,
    @Body() required PatientStateChangeRequest body,
  });

  /// Announcements by status, with the counts of each status and of dismissals
  @GET('/platform/announcements')
  Future<AnnouncementList> platformAnnouncements({
    @Query('status') AnnouncementStatus? status,
  });

  /// Post a plain-text announcement to every clinic or to selected ones
  @POST('/platform/announcements')
  Future<Announcement> platformCreateAnnouncement({
    @Body() required CreateAnnouncementRequest body,
  });

  /// Edit an announcement that has not ended (a new body or level is a new version)
  @PATCH('/platform/announcements/{id}')
  Future<Announcement> platformUpdateAnnouncement({
    @Path('id') required String id,
    @Body() required UpdateAnnouncementRequest body,
  });

  /// End an announcement now (cancelling it when it has not started)
  @POST('/platform/announcements/{id}/end')
  Future<Announcement> platformEndAnnouncement({
    @Path('id') required String id,
  });

  /// Rename an area
  @PATCH('/platform/areas/{id}')
  Future<Area> platformRenameArea({
    @Path('id') required String id,
    @Body() required PlaceNameRequest body,
  });

  /// Archive an area: no longer offered to branches; kept on branches that hold it
  @POST('/platform/areas/{id}/archive')
  Future<Area> platformArchiveArea({@Path('id') required String id});

  /// Restore an archived area: offered to branches again
  @POST('/platform/areas/{id}/restore')
  Future<Area> platformRestoreArea({@Path('id') required String id});

  /// Cities with their areas, and the counts of branches, clinics and doctors on each
  @GET('/platform/cities')
  Future<CityList> platformCities({
    @Query('includeArchived') String? includeArchived,
  });

  /// Add a city
  @POST('/platform/cities')
  Future<City> platformCreateCity({@Body() required PlaceNameRequest body});

  /// Rename a city
  @PATCH('/platform/cities/{id}')
  Future<City> platformRenameCity({
    @Path('id') required String id,
    @Body() required PlaceNameRequest body,
  });

  /// Archive a city: no longer offered to branches; kept on branches that hold it
  @POST('/platform/cities/{id}/archive')
  Future<City> platformArchiveCity({@Path('id') required String id});

  /// Add an area to a city
  @POST('/platform/cities/{id}/areas')
  Future<Area> platformCreateArea({
    @Path('id') required String id,
    @Body() required PlaceNameRequest body,
  });

  /// Restore an archived city: offered to branches again
  @POST('/platform/cities/{id}/restore')
  Future<City> platformRestoreCity({@Path('id') required String id});

  /// The platform’s clinical lists and which version of each is live
  @GET('/platform/clinical-lists')
  Future<ClinicalLists> platformClinicalLists();

  /// Hide a list from every clinic; doctors go on with free text and favourites
  @POST('/platform/clinical-lists/{key}/hide')
  Future<HiddenClinicalList> platformClinicalListHide({
    @Path('key') required ClinicalListKey key,
    @Body() required ClinicalListReasonRequest body,
  });

  /// A list’s versions, newest first, with their review and last enabling
  @GET('/platform/clinical-lists/{key}/versions')
  Future<ClinicalListVersions> platformClinicalListVersions({
    @Path('key') required ClinicalListKey key,
  });

  /// «ما تغيّر» between a version and another (the live one by default)
  @GET('/platform/clinical-lists/{key}/versions/{version}/diff')
  Future<ClinicalListDiff> platformClinicalListDiff({
    @Path('key') required ClinicalListKey key,
    @Path('version') required String version,
    @Query('from') String? from,
  });

  /// Make a reviewed version the live one for every clinic
  @POST('/platform/clinical-lists/{key}/versions/{version}/enable')
  Future<ClinicalList> platformClinicalListEnable({
    @Path('key') required ClinicalListKey key,
    @Path('version') required String version,
    @Body() required ClinicalListReasonRequest body,
  });

  /// Browse a version’s items by page
  @GET('/platform/clinical-lists/{key}/versions/{version}/items')
  Future<ClinicalListItems> platformClinicalListItems({
    @Path('key') required ClinicalListKey key,
    @Path('version') required String version,
    @Query('page') int? page = 1,
  });

  /// Search a version’s items by name, drug group and the special-prescription mark
  @POST('/platform/clinical-lists/{key}/versions/{version}/items/search')
  Future<ClinicalListFound> platformClinicalListItemsSearch({
    @Path('key') required ClinicalListKey key,
    @Path('version') required String version,
    @Body() required SearchClinicalListRequest body,
  });

  /// Record a version’s clinical review, once; of a consent’s texts, once for each profession
  @POST('/platform/clinical-lists/{key}/versions/{version}/review')
  Future<ClinicalListVersion> platformClinicalListReview({
    @Path('key') required ClinicalListKey key,
    @Path('version') required String version,
    @Body() required ReviewClinicalListRequest body,
  });

  /// Clinics, newest first; search by name
  @GET('/platform/clinics')
  Future<ClinicList> platformClinics({@Query('search') String? search});

  /// Create a clinic and its owner; returns the owner’s setup link once
  @POST('/platform/clinics')
  Future<ClinicCreated> platformCreateClinic({
    @Body() required CreateClinicRequest body,
  });

  /// A clinic and its owner card
  @GET('/platform/clinics/{id}')
  Future<ClinicDetail> platformClinic({@Path('id') required String id});

  /// Change a clinic’s type (and so its plan), status or subscription end date
  @PATCH('/platform/clinics/{id}')
  Future<ClinicDetail> platformUpdateClinic({
    @Path('id') required String id,
    @Body() required UpdateClinicRequest body,
  });

  /// A clinic’s plan and every catalogue key with plan value, override and effective value
  @GET('/platform/clinics/{id}/entitlements')
  Future<ClinicEntitlements> platformClinicEntitlements({
    @Path('id') required String id,
  });

  /// Reset a member’s TOTP by their phone (ends all their sessions)
  @POST('/platform/clinics/{id}/members/reset-mfa')
  Future<void> platformMemberResetMfa({
    @Path('id') required String id,
    @Body() required MemberMfaResetRequest body,
  });

  /// A clinic’s messaging health: states and counts, no number
  @GET('/platform/clinics/{id}/messaging')
  Future<ClinicMessaging> clinicMessaging({@Path('id') required String id});

  /// Stop a clinic’s automatic messages, or allow them again
  @PUT('/platform/clinics/{id}/messaging/stop')
  Future<ClinicMessagingStopped> clinicMessagingStop({
    @Path('id') required String id,
    @Body() required StopClinicMessaging body,
  });

  /// Remove a clinic’s override of one key
  @DELETE('/platform/clinics/{id}/overrides/{key}')
  Future<EntitlementItem> platformRemoveOverride({
    @Path('id') required String id,
    @Path('key') required String key,
  });

  /// Set or change a clinic’s override of one key (reason required, optional expiry)
  @PUT('/platform/clinics/{id}/overrides/{key}')
  Future<EntitlementItem> platformSetOverride({
    @Path('id') required String id,
    @Path('key') required String key,
    @Body() required SetOverrideRequest body,
  });

  /// Every change of one key for a clinic, newest first
  @GET('/platform/clinics/{id}/overrides/{key}/history')
  Future<OverrideHistory> platformOverrideHistory({
    @Path('id') required String id,
    @Path('key') required String key,
  });

  /// Correct a pending owner’s phone; returns the new setup link once
  @PATCH('/platform/clinics/{id}/owner')
  Future<SetupLinkIssued> platformOwnerPhone({
    @Path('id') required String id,
    @Body() required OwnerPhoneRequest body,
  });

  /// End every session of an owner
  @POST('/platform/clinics/{id}/owner/end-sessions')
  Future<void> platformOwnerEndSessions({
    @Path('id') required String id,
    @Body() required OwnerActionRequest body,
  });

  /// Reset an owner’s TOTP: enrol again at next sign-in (ends the owner’s sessions)
  @POST('/platform/clinics/{id}/owner/reset-mfa')
  Future<void> platformOwnerResetMfa({
    @Path('id') required String id,
    @Body() required OwnerActionRequest body,
  });

  /// Issue a new setup link to an owner (ends the owner’s sessions)
  @POST('/platform/clinics/{id}/owner/setup-link')
  Future<SetupLinkIssued> platformOwnerSetupLink({
    @Path('id') required String id,
    @Body() required OwnerActionRequest body,
  });

  /// The clinic’s public address
  @GET('/platform/clinics/{id}/public-address')
  Future<ClinicPublicAddress> platformClinicAddress({
    @Path('id') required String id,
  });

  /// Change a clinic’s public address; the old one leads to it for 12 months
  @PUT('/platform/clinics/{id}/public-address')
  Future<ClinicPublicAddress> platformClinicAddressChange({
    @Path('id') required String id,
    @Body() required ChangeAddressRequest body,
  });

  /// Every setting of a clinic with its effective value, source and lock
  @GET('/platform/clinics/{id}/settings')
  Future<ClinicSettingList> platformClinicSettings({
    @Path('id') required String id,
  });

  /// Unlock a clinic’s setting; the value is inherited again
  @DELETE('/platform/clinics/{id}/settings/{key}/lock')
  Future<SettingView> platformUnlockSetting({
    @Path('id') required String id,
    @Path('key') required String key,
  });

  /// Set and lock a clinic’s value of one setting («قفل بقيمة»)
  @PUT('/platform/clinics/{id}/settings/{key}/lock')
  Future<SettingView> platformLockSetting({
    @Path('id') required String id,
    @Path('key') required String key,
    @Body() required LockSettingRequest body,
  });

  /// A clinic’s support grants: this super admin’s open one and the log
  @GET('/platform/clinics/{id}/support-grants')
  Future<PlatformSupportGrants> platformSupportGrants({
    @Path('id') required String id,
  });

  /// Open read-only support access to a clinic; answers the hand-off URL
  @POST('/platform/clinics/{id}/support-grants')
  Future<OpenedSupportGrant> platformOpenSupportGrant({
    @Path('id') required String id,
    @Body() required OpenSupportGrantRequest body,
  });

  /// The limits a clinic would have under another type, against its current use
  @GET('/platform/clinics/{id}/type-preview')
  Future<TypePreview> platformTypePreview({
    @Path('id') required String id,
    @Query('type') required ClinicType type,
  });

  /// A clinic’s usage: today, its members and branches, and 30 Damascus days
  @GET('/platform/clinics/{id}/usage')
  Future<ClinicUsage> platformClinicUsage({@Path('id') required String id});

  /// Every flag declared in code, with its mode, clinics, reason and last change
  @GET('/platform/flags')
  Future<FlagList> platformFlags();

  /// Set a flag off for all, on for all or on for selected clinics
  @PUT('/platform/flags/{key}')
  Future<FlagView> platformSetFlag({
    @Path('key') required String key,
    @Body() required SetFlagRequest body,
  });

  /// The platform’s number, the clinics that need attention and the stop of all sending
  @GET('/platform/messaging')
  Future<PlatformMessaging> platformMessaging();

  /// Unlink the platform’s number, or stop a link that was not finished
  @DELETE('/platform/messaging/link')
  Future<PlatformMessaging> platformNumberUnlink();

  /// Start linking the platform’s number
  @POST('/platform/messaging/link')
  Future<PlatformMessaging> platformNumberLink({
    @Body() required LinkPlatformNumber body,
  });

  /// The QR to scan with the platform’s phone (never stored)
  @GET('/platform/messaging/qr')
  Future<WhatsAppQr> platformNumberQr();

  /// Stop every clinic’s automatic messages, or allow them again; verification goes on
  @PUT('/platform/messaging/stop-all')
  Future<PlatformMessaging> platformMessagingStopAll({
    @Body() required StopAllMessaging body,
  });

  /// A branch’s place: before and after, and who changed it
  @GET('/platform/places/{id}')
  Future<PlaceReview> platformPlace({@Path('id') required String id});

  /// The place is right, or goes back to the owner with a note
  @POST('/platform/places/{id}/check')
  Future<PlaceReview> platformPlaceCheck({
    @Path('id') required String id,
    @Body() required CheckPlaceRequest body,
  });

  /// End this super admin’s open grant
  @POST('/platform/support-grants/{id}/end')
  Future<SupportGrantView> platformEndSupportGrant({
    @Path('id') required String id,
  });

  /// A new single-use hand-off for this super admin’s open grant («فتح عيادة الويب»)
  @POST('/platform/support-grants/{id}/handoff')
  Future<SupportHandoff> platformSupportHandoff({
    @Path('id') required String id,
  });

  /// The doctors’ requests, branch places and ending licences, oldest first
  @GET('/platform/verifications')
  Future<VerificationQueue> platformVerifications({
    @Query('list') required VerificationListKey list,
    @Query('cursor') String? cursor,
  });

  /// Doctors’ requests by a part of the name
  @POST('/platform/verifications/search')
  Future<VerificationQueue> platformVerificationSearch({
    @Body() required SearchVerificationsRequest body,
  });

  /// One doctor: what was sent beside what is approved, and the papers
  @GET('/platform/verifications/{id}')
  Future<VerificationReview> platformVerification({
    @Path('id') required String id,
  });

  /// Verify the doctor for every clinic they work in
  @POST('/platform/verifications/{id}/approve')
  Future<VerificationReview> platformVerificationApprove({
    @Path('id') required String id,
    @Body() required ApproveVerificationRequest body,
  });

  /// One page of a paper as an image; each opening is audited
  @GET('/platform/verifications/{id}/papers/{paperId}')
  @DioResponseType(ResponseType.stream)
  Stream<String> platformVerificationPaper({
    @Path('id') required String id,
    @Path('paperId') required String paperId,
    @Query('page') int? page,
  });

  /// Let a stopped doctor send again
  @POST('/platform/verifications/{id}/reopen')
  Future<VerificationReview> platformVerificationReopen({
    @Path('id') required String id,
    @Body() required ReopenVerificationRequest body,
  });

  /// Send papers back, each with a note
  @POST('/platform/verifications/{id}/return')
  Future<VerificationReview> platformVerificationReturn({
    @Path('id') required String id,
    @Body() required ReturnVerificationRequest body,
  });

  /// Refuse a request, or stop a verified doctor: out of the public pages at once
  @POST('/platform/verifications/{id}/stop')
  Future<VerificationReview> platformVerificationStop({
    @Path('id') required String id,
    @Body() required StopVerificationRequest body,
  });

  /// The versions of the voice pack, newest first, with checks and progress
  @GET('/platform/voice-packs')
  Future<VoicePackList> platformVoicePacks();

  /// Start sending a pack’s archive; one not finished by the same person ends
  @POST('/platform/voice-packs/uploads')
  Future<Upload> platformVoicePackUpload({
    @Body() required StartVoicePackRequest body,
  });

  /// Send the chunk that starts at `offset`
  @PUT('/platform/voice-packs/uploads/{uploadId}/chunks/{offset}')
  Future<UploadOffset> platformVoicePackChunk({
    @Path('uploadId') required String uploadId,
    @Path('offset') required int offset,
    @Body() required File body,
  });

  /// Make the pack of the archive sent; its sounds are checked in the background
  @POST('/platform/voice-packs/uploads/{uploadId}/commit')
  Future<VoicePackHead> platformVoicePackCommit({
    @Path('uploadId') required String uploadId,
  });

  /// A pack’s clips in listening order, by their mark
  @GET('/platform/voice-packs/{id}/clips')
  Future<VoiceClipList> platformVoicePackClips({
    @Path('id') required String id,
    @Query('mark') VoiceClipFilter? mark = VoiceClipFilter.all,
    @Query('cursor') String? cursor,
  });

  /// The sound of a clip under review
  @GET('/platform/voice-packs/{id}/clips/{key}/audio')
  @DioResponseType(ResponseType.stream)
  Stream<String> platformVoicePackClipAudio({
    @Path('id') required String id,
    @Path('key') required String key,
  });

  /// Record what the listener heard; «خطأ» on a published clip stops it everywhere
  @PUT('/platform/voice-packs/{id}/clips/{key}/mark')
  Future<MarkedVoiceClip> platformVoicePackClipMark({
    @Path('id') required String id,
    @Path('key') required String key,
    @Body() required MarkVoiceClipRequest body,
  });

  /// Give a reviewed version to every clinic
  @POST('/platform/voice-packs/{id}/publish')
  Future<VoicePackHead> platformVoicePackPublish({
    @Path('id') required String id,
    @Body() required VoicePackChangeRequest body,
  });

  /// Return every clinic to a version published before
  @POST('/platform/voice-packs/{id}/restore')
  Future<VoicePackHead> platformVoicePackRestore({
    @Path('id') required String id,
    @Body() required VoicePackChangeRequest body,
  });

  /// The clinic’s public page: its state, what is missing and its doctors
  @GET('/public-page')
  Future<PublicPage> publicPageRead();

  /// Whether an address may be chosen
  @POST('/public-page/address/check')
  Future<AddressAnswer> publicPageAddressCheck({
    @Body() required CheckAddressRequest body,
  });

  /// Which service’s price the page shows for a doctor, or none
  @PUT('/public-page/doctors/{memberId}/fee')
  Future<PublicPage> publicPageFee({
    @Path('memberId') required String memberId,
    @Body() required SetDoctorFeeRequest body,
  });

  /// Hide or show a doctor’s photo or text on the clinic’s page
  @PUT('/public-page/doctors/{memberId}/hidden')
  Future<PublicPage> publicPageHidden({
    @Path('memberId') required String memberId,
    @Body() required HideDoctorPartsRequest body,
  });

  /// Visits, bookings and cancellations since publishing, as counts
  @GET('/public-page/figures')
  Future<PublicPageFigures> publicPageFigures();

  /// What the clinic’s or a doctor’s poster prints
  @GET('/public-page/poster')
  Future<PublicPoster> publicPagePoster();

  /// Publish the page, the first time with its address, or publish it again
  @POST('/public-page/publish')
  Future<PublicPage> publicPagePublish({
    @Body() required PublishPageRequest body,
  });

  /// Stop the page: it gives the phone only; bookings and the address stay
  @POST('/public-page/stop')
  Future<PublicPage> publicPageStop({@Body() required StopPageRequest body});

  /// Prove a number to delete its account; one answer for every number, and no session
  @POST('/public/account-deletion')
  Future<PhoneProof> webDeletionStart({
    @Body() required WebDeletionRequest body,
  });

  /// How the deletion stands, for the device that began it
  @GET('/public/account-deletion/{id}')
  Future<WebDeletion> webDeletionRead({@Path('id') required String id});

  /// Whose account it is
  @POST('/public/account-deletion/{id}/birth-year')
  Future<WebDeletion> webDeletionBirthYear({
    @Path('id') required String id,
    @Body() required WebDeletionBirthYear body,
  });

  /// Prove the number at reception, which is not told what for
  @POST('/public/account-deletion/{id}/claim')
  Future<ReceptionCode> webDeletionClaim({@Path('id') required String id});

  /// Delete the account in 14 days, or start its wait; the same command answers the same
  @POST('/public/account-deletion/{id}/confirm')
  Future<WebDeletion> webDeletionConfirm({
    @Path('id') required String id,
    @Body() required WebDeletionConfirm body,
  });

  /// After three wrong years: a code reception answers from an identity paper
  @POST('/public/account-deletion/{id}/identity-claim')
  Future<ReceptionCode> webDeletionIdentityClaim({
    @Path('id') required String id,
  });

  /// The oldest and newest version of the app, and whether the service is stopped for work
  @GET('/public/app-config')
  Future<AppConfig> publicAppConfig({
    @Query('platform') required AppPlatform platform,
    @Query('version') required String version,
  });

  /// A clinic’s public page, or that it is stopped
  @GET('/public/clinics/{address}')
  Future<PublicClinic> publicClinic({@Path('address') required String address});

  /// A listed doctor in one branch, or the branches to choose from
  @GET('/public/clinics/{address}/doctors/{slug}')
  Future<PublicDoctorPage> publicDoctor({
    @Path('address') required String address,
    @Path('slug') required String slug,
    @Query('branch') String? branch,
  });

  /// The free times and numbers of a type under the clinic’s online rules
  @GET('/public/clinics/{address}/doctors/{slug}/free-time')
  Future<PublicFreeTime> publicDoctorFreeTime({
    @Path('address') required String address,
    @Path('slug') required String slug,
    @Query('from') required PublicDay from,
    @Query('typeId') required String typeId,
    @Query('branch') String? branch,
    @Query('days') int? days,
  });

  /// The photo of a listed doctor, unless the clinic hides it
  @GET('/public/clinics/{address}/doctors/{slug}/photo/{photoId}')
  @DioResponseType(ResponseType.stream)
  Stream<String> publicDoctorPhoto({
    @Path('address') required String address,
    @Path('slug') required String slug,
    @Path('photoId') required String photoId,
  });

  /// The appointment types the doctor takes online in the branch
  @GET('/public/clinics/{address}/doctors/{slug}/types')
  Future<PublicTypeList> publicDoctorTypes({
    @Path('address') required String address,
    @Path('slug') required String slug,
    @Query('branch') String? branch,
  });

  /// The nearest free time of each listed doctor who takes online bookings
  @GET('/public/clinics/{address}/next')
  Future<PublicNextList> publicClinicNext({
    @Path('address') required String address,
  });

  /// Count one visit of today: no cookie, no address and nothing of the visitor is kept
  @POST('/public/clinics/{address}/visits')
  Future<void> publicClinicVisit({@Path('address') required String address});

  /// Listed doctors and clinics by name, place and specialty; nothing asked for is kept
  @POST('/public/doctors/search')
  Future<DoctorSearchResult> publicDoctorSearch({
    @Body() required DoctorSearch body,
  });

  /// Hold a time or a number for five minutes while booking
  @POST('/public/holds')
  Future<Hold> publicHoldCreate({@Body() required CreateHoldRequest body});

  /// Leave the time to others
  @DELETE('/public/holds/{id}')
  Future<void> publicHoldRelease({@Path('id') required String id});

  /// Whether the hold still stands, for the device that made it
  @GET('/public/holds/{id}')
  Future<Hold> publicHoldRead({@Path('id') required String id});

  /// Five more minutes, fifteen in all
  @POST('/public/holds/{id}/extend')
  Future<Hold> publicHoldExtend({@Path('id') required String id});

  /// A vector tile of Syria from the platform’s own server
  @GET('/public/map/tiles/{z}/{x}/{y}')
  @DioResponseType(ResponseType.stream)
  Stream<String> publicMapTile({
    @Path('z') required int z,
    @Path('x') required int x,
    @Path('y') required int y,
  });

  /// The cities, areas and specialties the search can be narrowed to
  @GET('/public/places')
  Future<PublicPlaces> publicPlaces();

  /// The privacy text in force and what changed in it
  @GET('/public/privacy')
  Future<PrivacyText> publicPrivacy();

  /// A ticket’s place in the queue, for the QR page: numbers only, no personal data
  @GET('/public/queue/{token}')
  Future<PublicQueueStatus> publicQueueStatus({
    @Path('token') required String token,
  });

  /// The branch’s calls of today and what each screen did with them
  @GET('/queue/calls')
  Future<CallLog> queueCallLog({
    @Query('branchId') required String branchId,
    @Query('cursor') String? cursor,
    @Query('memberId') String? memberId,
    @Query('unheard') String? unheard,
  });

  /// Undo «التالي» within 8 seconds while nothing else changed
  @POST('/queue/calls/{callId}/undo')
  Future<QueueCardResult> queueCallUndo({
    @Path('callId') required String callId,
    @Body() required QueueCommandRequest body,
  });

  /// Send the patient in the room back to waiting, first among the waiting
  @POST('/queue/entries/{appointmentId}/back-to-waiting')
  Future<QueueMoveResult> queueBackToWaiting({
    @Path('appointmentId') required String appointmentId,
    @Body() required QueueCommandRequest body,
  });

  /// Call a specific waiting patient now
  @POST('/queue/entries/{appointmentId}/call')
  Future<QueueCallResult> queueCallEntry({
    @Path('appointmentId') required String appointmentId,
    @Body() required QueueCallEntryRequest body,
  });

  /// Put a waiting patient at the top of the queue as an emergency («طارئ»)
  @POST('/queue/entries/{appointmentId}/emergency')
  Future<QueueMoveResult> queueEmergency({
    @Path('appointmentId') required String appointmentId,
    @Body() required QueueEmergencyRequest body,
  });

  /// Move a waiting patient up, down, after the next one or after a chosen patient
  @POST('/queue/entries/{appointmentId}/move')
  Future<QueueMoveResult> queueMove({
    @Path('appointmentId') required String appointmentId,
    @Body() required QueueMoveRequest body,
  });

  /// Reopen a visit done today: back in the room
  @POST('/queue/entries/{appointmentId}/reopen')
  Future<QueueMoveResult> queueReopen({
    @Path('appointmentId') required String appointmentId,
    @Body() required QueueCommandRequest body,
  });

  /// Reprint a waiting patient’s ticket: the same link, marked as a copy
  @GET('/queue/entries/{appointmentId}/ticket')
  Future<Ticket> queueTicket({
    @Path('appointmentId') required String appointmentId,
  });

  /// The doctor’s own queue of today («دوري»)
  @GET('/queue/mine')
  Future<QueueMine> queueMine({@Query('branchId') String? branchId});

  /// The branch’s waiting-room screens with their status, last call and device
  @GET('/queue/screens')
  Future<QueueScreenList> queueScreens({
    @Query('branchId') required String branchId,
  });

  /// Add a screen to a branch with the doctors or rooms it shows (unpaired)
  @POST('/queue/screens')
  Future<QueueScreenResult> queueScreenCreate({
    @Body() required CreateQueueScreen body,
  });

  /// Rename a screen or change what it shows
  @PATCH('/queue/screens/{id}')
  Future<QueueScreenResult> queueScreenUpdate({
    @Path('id') required String id,
    @Body() required UpdateQueueScreen body,
  });

  /// Pair a screen with the code its TV shows
  @POST('/queue/screens/{id}/pair')
  Future<QueueScreenResult> queueScreenPair({
    @Path('id') required String id,
    @Body() required PairQueueScreen body,
  });

  /// Revoke a screen: it leaves the list and its TV’s token stops working
  @POST('/queue/screens/{id}/revoke')
  Future<void> queueScreenRevoke({@Path('id') required String id});

  /// Show «اختبار» on a paired screen for 3 s, or test its sound
  @POST('/queue/screens/{id}/test')
  Future<void> queueScreenTest({
    @Path('id') required String id,
    @Body() required TestQueueScreen body,
  });

  /// Find today’s appointments of a branch by name, last phone digits or file number
  @POST('/queue/search')
  Future<QueueSearchResult> queueSearch({
    @Body() required QueueSearchRequest body,
  });

  /// The branch’s queue settings: each doctor’s walk-in rule and room, tickets
  @GET('/queue/settings')
  Future<QueueSettings> queueSettings({
    @Query('branchId') required String branchId,
  });

  /// Save the branch’s ticket width and what tickets and screens name
  @PATCH('/queue/settings/branch/{branchId}')
  Future<QueueBranchSettingsResult> queueBranchSettingsUpdate({
    @Path('branchId') required String branchId,
    @Body() required UpdateQueueBranchSettingsRequest body,
  });

  /// Save a doctor’s walk-in rule (from their next occurrence) and default room
  @PATCH('/queue/settings/doctors/{memberId}')
  Future<QueueDoctorSettingResult> queueDoctorSettingUpdate({
    @Path('memberId') required String memberId,
    @Query('branchId') required String branchId,
    @Body() required UpdateQueueDoctorSettingRequest body,
  });

  /// Today’s queue of each doctor in a branch, with the day summary
  @GET('/queue/today')
  Future<QueueToday> queueToday({@Query('branchId') required String branchId});

  /// A branch’s voice document, the ready phrases and what applies now
  @GET('/queue/voice')
  Future<QueueVoice> queueVoice({@Query('branchId') required String branchId});

  /// Save the branch’s voice document; its screens follow within seconds
  @PUT('/queue/voice')
  Future<QueueVoice> queueVoiceSave({@Body() required SaveQueueVoice body});

  /// The same list for «استمع» and the reception’s window
  @GET('/queue/voice/clips')
  Future<PlayList> queueVoiceClips({
    @Query('branchId') required String branchId,
  });

  /// Mute the branch’s screens for a while, or give the sound back
  @PUT('/queue/voice/mute')
  Future<VoiceMute> queueVoiceMute({@Body() required MuteQueueVoice body});

  /// What the reception’s own window did with the calls, and its sound
  @POST('/queue/voice/results')
  Future<void> queueVoiceResults({@Body() required WindowVoiceReport body});

  /// The branch’s doctors with a shift today, and where a walk-in would go now
  @GET('/queue/walk-in-options')
  Future<QueueWalkInOptions> queueWalkInOptions({
    @Query('branchId') required String branchId,
  });

  /// Add a walk-in (with a new chart, in one transaction) to a doctor’s shift now
  @POST('/queue/walk-ins')
  Future<AddWalkInResult> queueWalkIn({@Body() required AddWalkInRequest body});

  /// Clear the doctor’s delay for the occurrence
  @DELETE('/queue/{queueId}/delay')
  Future<QueueDelayResult> queueDelayClear({
    @Path('queueId') required String queueId,
    @Body() required QueueDelayClearRequest body,
  });

  /// Record the doctor’s delay for the occurrence, or that they started
  @PUT('/queue/{queueId}/delay')
  Future<QueueDelayResult> queueDelaySet({
    @Path('queueId') required String queueId,
    @Body() required QueueDelayRequest body,
  });

  /// Who would be told of a delay of so many minutes, and how (nothing is written)
  @POST('/queue/{queueId}/delay/audience')
  Future<DelayAudience> queueDelayAudience({
    @Path('queueId') required String queueId,
    @Body() required DelayAudienceRequest body,
  });

  /// A doctor’s list of today’s occurrence, for print
  @GET('/queue/{queueId}/list')
  Future<QueueList> queueList({@Path('queueId') required String queueId});

  /// Finish the patient in the room and call the first waiting one («التالي»)
  @POST('/queue/{queueId}/next')
  Future<QueueCallResult> queueNext({
    @Path('queueId') required String queueId,
    @Body() required QueueNextRequest body,
  });

  /// Call the patient in the room again
  @POST('/queue/{queueId}/recall')
  Future<QueueRecallResult> queueRecall({
    @Path('queueId') required String queueId,
    @Body() required QueueCommandRequest body,
  });

  /// Set the doctor’s room for the day (null: the default room)
  @PUT('/queue/{queueId}/room')
  Future<QueueCardResult> queueRoomSet({
    @Path('queueId') required String queueId,
    @Body() required QueueRoomRequest body,
  });

  /// A short-lived Centrifugo connection token for the member’s and the branch’s channels
  @GET('/realtime/token')
  Future<RealtimeToken> realtimeToken({
    @Query('chartIds') String? chartIds,
    @Query('visitIds') String? visitIds,
  });

  /// The reports the reader may open, with this month’s main figure on each
  @GET('/reports')
  Future<ReportsHome> reportsHome({
    @Query('branchIds') ReportIdList? branchIds,
    @Query('currency') BillingCurrency? currency,
    @Query('month') String? month,
  });

  /// The caller’s own files, newest first
  @GET('/reports/files')
  Future<ReportFileList> reportFilesList();

  /// Asks for a report as a file; it is made in the background
  @POST('/reports/files')
  Future<ReportFile> reportFileCreate({
    @Body() required ReportFileRequest body,
  });

  /// A link of five minutes to one of the caller’s own files
  @POST('/reports/files/{id}/link')
  Future<FileLink> reportFileLink({@Path('id') required String id});

  /// Records a call about an unpaid installment
  @POST('/reports/installments/{installmentId}/calls')
  Future<InstallmentCallResult> installmentCallAdd({
    @Path('installmentId') required String installmentId,
    @Body() required InstallmentCallRequest body,
  });

  /// One report with its figures, series and groups
  @GET('/reports/{key}')
  Future<Report> reportRead({
    @Path('key') required ReportKey key,
    @Query('basis') InstallmentBasis? basis,
    @Query('branchIds') ReportIdList? branchIds,
    @Query('currency') BillingCurrency? currency,
    @Query('from') String? from,
    @Query('groupBy') ReportGroupBy? groupBy,
    @Query('memberIds') ReportIdList? memberIds,
    @Query('period') ReportPeriod? period,
    @Query('to') String? to,
  });

  /// The rows behind a figure or a group of a report
  @GET('/reports/{key}/rows')
  Future<ReportRows> reportRowsRead({
    @Path('key') required ReportKey key,
    @Query('rowsKey') required String rowsKey,
    @Query('basis') InstallmentBasis? basis,
    @Query('branchIds') ReportIdList? branchIds,
    @Query('currency') BillingCurrency? currency,
    @Query('cursor') String? cursor,
    @Query('from') String? from,
    @Query('groupBy') ReportGroupBy? groupBy,
    @Query('memberIds') ReportIdList? memberIds,
    @Query('period') ReportPeriod? period,
    @Query('to') String? to,
  });

  /// The clinic’s appointment types by name
  @GET('/scheduling/appointment-types')
  Future<AppointmentTypeList> schedulingTypesList({
    @Query('archived') String? archived,
  });

  /// Add an appointment type
  @POST('/scheduling/appointment-types')
  Future<AppointmentType> schedulingTypesCreate({
    @Body() required CreateAppointmentTypeRequest body,
  });

  /// Add a specialty’s starter set of types to a clinic that has none
  @POST('/scheduling/appointment-types/starter')
  Future<AppointmentTypeList> schedulingTypesStarter({
    @Body() required StarterSetRequest body,
  });

  /// Edit an appointment type
  @PATCH('/scheduling/appointment-types/{id}')
  Future<AppointmentType> schedulingTypesUpdate({
    @Path('id') required String id,
    @Body() required UpdateAppointmentTypeRequest body,
  });

  /// Archive an appointment type: booked appointments keep it
  @POST('/scheduling/appointment-types/{id}/archive')
  Future<AppointmentType> schedulingTypesArchive({
    @Path('id') required String id,
    @Body() required SchedulingArchiveRequest body,
  });

  /// The bookings that no longer fit a type’s doctors and rooms
  @POST('/scheduling/appointment-types/{id}/preview')
  Future<AppointmentTypePreview> schedulingTypePreview({
    @Path('id') required String id,
    @Body() required TypePreviewRequest body,
  });

  /// Restore an archived appointment type
  @POST('/scheduling/appointment-types/{id}/restore')
  Future<AppointmentType> schedulingTypesRestore({
    @Path('id') required String id,
    @Body() required SchedulingArchiveRequest body,
  });

  /// The branch’s day by doctor or by room, everything the calendar draws
  @GET('/scheduling/calendar/day')
  Future<CalendarDay> schedulingCalendarDay({
    @Query('branchId') required String branchId,
    @Query('date') String? date,
    @Query('doctorId') String? doctorId,
    @Query('groupBy') CalendarGroupBy? groupBy,
    @Query('includePhone') String? includePhone,
  });

  /// The branch’s month: counts, leave, closures, days off and queue fill
  @GET('/scheduling/calendar/month')
  Future<CalendarMonth> schedulingCalendarMonth({
    @Query('branchId') required String branchId,
    @Query('month') required String month,
    @Query('doctorId') String? doctorId,
  });

  /// One doctor’s week in a branch
  @GET('/scheduling/calendar/week')
  Future<CalendarWeek> schedulingCalendarWeek({
    @Query('branchId') required String branchId,
    @Query('doctorId') required String doctorId,
    @Query('from') required String from,
  });

  /// The doctors the booking form offers in a branch
  @GET('/scheduling/doctors')
  Future<BookingDoctorList> schedulingDoctors({
    @Query('branchId') required String branchId,
  });

  /// A branch’s leave, extra shifts and closures by date
  @GET('/scheduling/exceptions')
  Future<ScheduleExceptionList> schedulingExceptionsList({
    @Query('branchId') required String branchId,
    @Query('page') int? page = 1,
    @Query('when') ExceptionWhen? whenValue = ExceptionWhen.upcoming,
    @Query('doctorId') String? doctorId,
    @Query('kind') ExceptionKind? kind,
  });

  /// Add a leave, an extra shift or a closure
  @POST('/scheduling/exceptions')
  Future<ScheduleException> schedulingExceptionsCreate({
    @Body() required CreateScheduleExceptionRequest body,
  });

  /// The bookings a leave, extra shift or closure would move
  @POST('/scheduling/exceptions/preview')
  Future<ExceptionPreview> schedulingExceptionsPreview({
    @Body() required CreateScheduleExceptionRequest body,
  });

  /// Remove a leave, an extra shift or a closure (kept in the history)
  @DELETE('/scheduling/exceptions/{id}')
  Future<ScheduleException> schedulingExceptionsRemove({
    @Path('id') required String id,
    @Query('expectedUpdatedAt') required DateTime expectedUpdatedAt,
  });

  /// Edit a leave, an extra shift or a closure
  @PATCH('/scheduling/exceptions/{id}')
  Future<ScheduleException> schedulingExceptionsUpdate({
    @Path('id') required String id,
    @Body() required UpdateScheduleExceptionRequest body,
  });

  /// The bookings an edit of a leave, extra shift or closure would move
  @POST('/scheduling/exceptions/{id}/preview')
  Future<ExceptionPreview> schedulingExceptionEditPreview({
    @Path('id') required String id,
    @Body() required UpdateScheduleExceptionRequest body,
  });

  /// A doctor’s free slots and queue shifts for a type in a branch
  @GET('/scheduling/free-time')
  Future<FreeTime> schedulingFreeTime({
    @Query('branchId') required String branchId,
    @Query('doctorId') required String doctorId,
    @Query('from') required String from,
    @Query('to') required String to,
    @Query('typeId') required String typeId,
    @Query('durationMinutes') int? durationMinutes,
    @Query('includeTaken') String? includeTaken,
  });

  /// Future appointments that no longer fit, with their cause and nearest free time
  @GET('/scheduling/needs-moving')
  Future<NeedsMoving> schedulingNeedsMoving({
    @Query('branchId') required String branchId,
    @Query('cause') NeedsMovingCause? cause,
    @Query('doctorId') String? doctorId,
  });

  /// How many appointments need moving in this member’s scope
  @GET('/scheduling/needs-moving/count')
  Future<NeedsMovingCount> schedulingNeedsMovingCount({
    @Query('branchId') required String branchId,
    @Header('x-shifa-background') String? xShifaBackground,
  });

  /// A branch’s rooms, chairs and devices by order
  @GET('/scheduling/rooms')
  Future<RoomList> schedulingRoomsList({
    @Query('branchId') required String branchId,
    @Query('archived') String? archived,
  });

  /// Add a room, chair or device to a branch (last in its order)
  @POST('/scheduling/rooms')
  Future<Room> schedulingRoomsCreate({@Body() required CreateRoomRequest body});

  /// Order a branch’s active rooms
  @PUT('/scheduling/rooms/order')
  Future<RoomList> schedulingRoomsOrder({
    @Body() required RoomOrderRequest body,
  });

  /// Rename a room or change its kind
  @PATCH('/scheduling/rooms/{id}')
  Future<Room> schedulingRoomsUpdate({
    @Path('id') required String id,
    @Body() required UpdateRoomRequest body,
  });

  /// Archive a room: no longer offered; never deleted
  @POST('/scheduling/rooms/{id}/archive')
  Future<Room> schedulingRoomsArchive({
    @Path('id') required String id,
    @Body() required SchedulingArchiveRequest body,
  });

  /// A room’s future bookings and the types that use it, before archiving it
  @GET('/scheduling/rooms/{id}/archive-preview')
  Future<RoomArchivePreview> schedulingRoomArchivePreview({
    @Path('id') required String id,
  });

  /// Restore an archived room (last in its branch’s order)
  @POST('/scheduling/rooms/{id}/restore')
  Future<Room> schedulingRoomsRestore({
    @Path('id') required String id,
    @Body() required SchedulingArchiveRequest body,
  });

  /// The doctors of a branch with the state of their week
  @GET('/scheduling/schedules')
  Future<ScheduleDoctorList> schedulingSchedulesList({
    @Query('branchId') required String branchId,
  });

  /// A doctor’s week in a branch: current, scheduled change and temporary week
  @GET('/scheduling/schedules/{id}')
  Future<Schedule> schedulingScheduleGet({
    @Path('id') required String id,
    @Query('branchId') required String branchId,
  });

  /// Save a doctor’s week in a branch from a date
  @PUT('/scheduling/schedules/{id}')
  Future<Schedule> schedulingScheduleSet({
    @Path('id') required String id,
    @Body() required SetScheduleRequest body,
  });

  /// Cancel a doctor’s scheduled change in a branch
  @DELETE('/scheduling/schedules/{id}/pending')
  Future<void> schedulingSchedulePendingCancel({
    @Path('id') required String id,
    @Query('branchId') required String branchId,
    @Query('expectedUpdatedAt') required DateTime expectedUpdatedAt,
  });

  /// How many bookings a week save would send to «مواعيد تحتاج نقلاً»
  @POST('/scheduling/schedules/{id}/preview')
  Future<SchedulePreview> schedulingSchedulePreview({
    @Path('id') required String id,
    @Body() required SetScheduleRequest body,
  });

  /// A doctor’s shifts in a branch on some dates, after leave, extra shifts and closures
  @GET('/scheduling/shifts')
  Future<ResolvedShiftList> schedulingShifts({
    @Query('branchId') required String branchId,
    @Query('doctorId') required String doctorId,
    @Query('from') required String from,
    @Query('to') required String to,
  });

  /// A new 6-digit pairing code for this TV, valid 10 minutes
  @POST('/screen-devices/pairing-codes')
  Future<ScreenPairingCode> screenPairingCreate();

  /// Whether the owner entered the code yet; the device token once paired
  @POST('/screen-devices/pairing-codes/poll')
  Future<ScreenPairingState> screenPairingPoll({
    @Body() required ScreenPairingPoll body,
  });

  /// A short-lived Centrifugo token for the paired screen’s own channel
  @GET('/screen/realtime-token')
  Future<ScreenRealtimeToken> screenRealtimeToken();

  /// The paired screen’s numbers: columns, last calls, the next shift
  @GET('/screen/state')
  Future<ScreenState> screenState({@Query('live') String? live});

  /// What the paired screen may play: the published version’s usable clips
  @GET('/screen/voice/clips')
  Future<PlayList> screenVoiceClips();

  /// What the paired screen did with the calls, and its sound
  @POST('/screen/voice/results')
  Future<void> screenVoiceResults({@Body() required ScreenVoiceReport body});

  /// What the clinic’s patients see by themselves in the app
  @GET('/settings/patient-app')
  Future<PatientAppSettings> patientAppSettingsGet();

  /// Save the patient app’s settings over the version they were read at
  @PUT('/settings/patient-app')
  Future<PatientAppSettings> patientAppSettingsSave({
    @Body() required SavePatientAppRequest body,
  });

  /// The clinic’s members with roles, scope and status
  @GET('/team/members')
  Future<MemberList> teamMembers();

  /// Add a member with roles; returns their link once
  @POST('/team/members')
  Future<MemberAdded> teamAddMember({@Body() required AddMemberRequest body});

  /// A member with toggles and the role defaults
  @GET('/team/members/{id}')
  Future<MemberDetail> teamMember({@Path('id') required String id});

  /// Change a member’s name, roles and sensitive toggles
  @PATCH('/team/members/{id}')
  Future<MemberDetail> teamUpdateMember({
    @Path('id') required String id,
    @Body() required UpdateMemberRequest body,
  });

  /// Deactivate a member; their sessions in this clinic end
  @POST('/team/members/{id}/deactivate')
  Future<MemberDetail> teamDeactivateMember({@Path('id') required String id});

  /// Correct a pending member’s phone; returns their new link once
  @PATCH('/team/members/{id}/phone')
  Future<MemberLinkIssued> teamMemberPhone({
    @Path('id') required String id,
    @Body() required MemberPhoneRequest body,
  });

  /// Reactivate a deactivated member
  @POST('/team/members/{id}/reactivate')
  Future<MemberDetail> teamReactivateMember({@Path('id') required String id});

  /// Reset a member’s TOTP; ends the member’s sessions
  @POST('/team/members/{id}/reset-mfa')
  Future<MemberDetail> teamMemberResetMfa({@Path('id') required String id});

  /// Issue a new link (staff recovery); ends the member’s sessions
  @POST('/team/members/{id}/setup-link')
  Future<MemberLinkIssued> teamMemberLink({@Path('id') required String id});

  /// The sensitive keys with the roles that grant each by default
  @GET('/team/permissions')
  Future<PermissionDefaults> teamPermissions();

  /// The sound of a usable clip, kept by the device for good
  @GET('/voice/clips/{sha256}')
  @DioResponseType(ResponseType.stream)
  Stream<String> voiceClipAudio({@Path('sha256') required String sha256});

  /// Events of a WhatsApp gateway container (signed; private network only)
  @POST('/webhooks/whatsapp/{container}')
  Future<void> whatsappWebhook({
    @Path('container') required String container,
    @Body() required File body,
  });
}
