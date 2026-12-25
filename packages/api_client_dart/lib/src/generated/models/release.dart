// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'release_action.dart';
import 'release_how.dart';
import 'release_state.dart';

part 'release.g.dart';

@JsonSerializable()
class Release {
  const Release({
    required this.allowed,
    required this.at,
    required this.byName,
    required this.earlierOpenedAt,
    required this.how,
    required this.openedAt,
    required this.state,
    required this.version,
  });

  factory Release.fromJson(Map<String, Object?> json) =>
      _$ReleaseFromJson(json);

  final List<ReleaseAction> allowed;
  @JsonKey(includeIfNull: true)
  final DateTime? at;
  @JsonKey(includeIfNull: true)
  final String? byName;
  @JsonKey(includeIfNull: true)
  final DateTime? earlierOpenedAt;
  @JsonKey(includeIfNull: true)
  final ReleaseHow? how;
  @JsonKey(includeIfNull: true)
  final DateTime? openedAt;
  final ReleaseState state;
  final int version;

  Map<String, Object?> toJson() => _$ReleaseToJson(this);
}
