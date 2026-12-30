// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'consent_kind.dart';
import 'consent_state.dart';

part 'consent_brief.g.dart';

@JsonSerializable()
class ConsentBrief {
  const ConsentBrief({
    required this.id,
    required this.kind,
    required this.onValue,
    required this.state,
  });

  factory ConsentBrief.fromJson(Map<String, Object?> json) =>
      _$ConsentBriefFromJson(json);

  final String id;
  final ConsentKind kind;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(includeIfNull: true, name: 'on')
  final String? onValue;
  final ConsentState state;

  Map<String, Object?> toJson() => _$ConsentBriefToJson(this);
}
