// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'save_health_sharing.g.dart';

@JsonSerializable()
class SaveHealthSharing {
  const SaveHealthSharing({
    required this.clinicId,
    required this.commandId,
    required this.onValue,
  });

  factory SaveHealthSharing.fromJson(Map<String, Object?> json) =>
      _$SaveHealthSharingFromJson(json);

  final String clinicId;
  final String commandId;

  /// The name has been replaced because it contains a keyword. Original name: `on`.
  @JsonKey(name: 'on')
  final bool onValue;

  Map<String, Object?> toJson() => _$SaveHealthSharingToJson(this);
}
