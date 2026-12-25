// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum AppointmentAction {
  @JsonValue('created')
  created('created'),
  @JsonValue('overbooked')
  overbooked('overbooked'),
  @JsonValue('rescheduled')
  rescheduled('rescheduled'),
  @JsonValue('confirmed')
  confirmed('confirmed'),
  @JsonValue('cancelled')
  cancelled('cancelled'),
  @JsonValue('moved_chart')
  movedChart('moved_chart'),
  @JsonValue('arrived')
  arrived('arrived'),
  @JsonValue('called')
  called('called'),
  @JsonValue('recalled')
  recalled('recalled'),
  @JsonValue('done')
  done('done'),
  @JsonValue('done_undone')
  doneUndone('done_undone'),
  @JsonValue('back_to_waiting')
  backToWaiting('back_to_waiting'),
  @JsonValue('no_show')
  noShow('no_show'),
  @JsonValue('no_show_undone')
  noShowUndone('no_show_undone'),
  @JsonValue('emergency')
  emergency('emergency'),
  @JsonValue('moved_in_queue')
  movedInQueue('moved_in_queue'),
  @JsonValue('cancel_requested')
  cancelRequested('cancel_requested'),
  @JsonValue('request_kept')
  requestKept('request_kept'),
  @JsonValue('unclear_reply')
  unclearReply('unclear_reply'),
  @JsonValue('request_accepted')
  requestAccepted('request_accepted'),
  @JsonValue('move_requested')
  moveRequested('move_requested'),
  @JsonValue('arrival_undone')
  arrivalUndone('arrival_undone');

  const AppointmentAction(this.json);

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
