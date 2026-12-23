// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'history_ending.g.dart';

@JsonSerializable()
class HistoryEnding {
  const HistoryEnding({
    required this.byName,
    required this.onValue,
    required this.reason,
  });

  factory HistoryEnding.fromJson(Map<String, Object?> json) =>
      _$HistoryEndingFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? byName;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final String onValue;
  final String reason;

  Map<String, Object?> toJson() => _$HistoryEndingToJson(this);
}
