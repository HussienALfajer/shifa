// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'call_confirm_cause.dart';
import 'call_confirm_state.dart';
import 'call_result.dart';

part 'call_confirm.g.dart';

@JsonSerializable()
class CallConfirm {
  const CallConfirm({
    required this.cause,
    required this.confirmBy,
    required this.results,
    required this.state,
  });

  factory CallConfirm.fromJson(Map<String, Object?> json) =>
      _$CallConfirmFromJson(json);

  @JsonKey(includeIfNull: true)
  final CallConfirmCause? cause;
  final DateTime confirmBy;
  final List<CallResult> results;
  final CallConfirmState state;

  Map<String, Object?> toJson() => _$CallConfirmToJson(this);
}
