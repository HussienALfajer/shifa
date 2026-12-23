// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum ClinicalAction {
  @JsonValue('edit_note')
  editNote('edit_note'),
  @JsonValue('copy_previous')
  copyPrevious('copy_previous'),
  @JsonValue('add_vitals')
  addVitals('add_vitals'),
  @JsonValue('add_diagnosis')
  addDiagnosis('add_diagnosis'),
  @JsonValue('edit_diagnosis')
  editDiagnosis('edit_diagnosis'),
  @JsonValue('add_service')
  addService('add_service'),
  @JsonValue('remove_service')
  removeService('remove_service'),
  @JsonValue('book_follow_up')
  bookFollowUp('book_follow_up'),
  @JsonValue('sign')
  sign('sign'),
  @JsonValue('add_addendum')
  addAddendum('add_addendum'),
  @JsonValue('attach')
  attach('attach'),
  @JsonValue('delete_empty')
  deleteEmpty('delete_empty'),
  @JsonValue('edit_history')
  editHistory('edit_history'),
  @JsonValue('end_history')
  endHistory('end_history'),
  @JsonValue('confirm_self_reported')
  confirmSelfReported('confirm_self_reported'),
  @JsonValue('mark_reviewed')
  markReviewed('mark_reviewed'),
  @JsonValue('resolve_problem')
  resolveProblem('resolve_problem'),
  @JsonValue('hide_attachment')
  hideAttachment('hide_attachment'),
  @JsonValue('restore_attachment')
  restoreAttachment('restore_attachment'),
  @JsonValue('edit_attachment')
  editAttachment('edit_attachment'),
  @JsonValue('view_hidden')
  viewHidden('view_hidden');

  const ClinicalAction(this.json);

  final String? json;
  String toJson() {
    final value = json;
    if (value == null) {
      throw StateError(
        'Cannot convert enum value with null JSON representation to String. '
        'This usually happens for \$unknown or @JsonValue(null) entries.',
      );
    }
    return value as String;
  }

  @override
  String toString() => json?.toString() ?? super.toString();
}
