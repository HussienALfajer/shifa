// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

@JsonEnum()
enum OfflineCommandType {
  @JsonValue('register_patient')
  registerPatient('register_patient'),
  @JsonValue('add_walk_in')
  addWalkIn('add_walk_in'),
  @JsonValue('arrive')
  arrive('arrive'),
  @JsonValue('no_show')
  noShow('no_show'),
  @JsonValue('undo_no_show')
  undoNoShow('undo_no_show'),
  @JsonValue('next')
  next('next'),
  @JsonValue('recall')
  recall('recall'),
  @JsonValue('call')
  call('call'),
  @JsonValue('back_to_waiting')
  backToWaiting('back_to_waiting'),
  @JsonValue('reopen')
  reopen('reopen'),
  @JsonValue('emergency')
  emergency('emergency'),
  @JsonValue('move')
  move('move'),
  @JsonValue('delay')
  delay('delay'),
  @JsonValue('clear_delay')
  clearDelay('clear_delay'),
  @JsonValue('room')
  room('room'),
  @JsonValue('issue_invoice')
  issueInvoice('issue_invoice'),
  @JsonValue('pay')
  pay('pay'),
  @JsonValue('deposit')
  deposit('deposit'),
  @JsonValue('refund')
  refund('refund');

  const OfflineCommandType(this.json);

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
