// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'waiting_approval.g.dart';

@JsonSerializable()
class WaitingApproval {
  const WaitingApproval({required this.decideBy, required this.moveOf});

  factory WaitingApproval.fromJson(Map<String, Object?> json) =>
      _$WaitingApprovalFromJson(json);

  final DateTime decideBy;
  @JsonKey(includeIfNull: true)
  final String? moveOf;

  Map<String, Object?> toJson() => _$WaitingApprovalToJson(this);
}
