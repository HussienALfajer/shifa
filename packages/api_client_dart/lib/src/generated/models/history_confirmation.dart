// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'history_confirmation.g.dart';

@JsonSerializable()
class HistoryConfirmation {
  const HistoryConfirmation({required this.at, required this.byName});

  factory HistoryConfirmation.fromJson(Map<String, Object?> json) =>
      _$HistoryConfirmationFromJson(json);

  final DateTime at;
  @JsonKey(includeIfNull: true)
  final String? byName;

  Map<String, Object?> toJson() => _$HistoryConfirmationToJson(this);
}
