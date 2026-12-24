// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'place_check_state.dart';

part 'place_check.g.dart';

@JsonSerializable()
class PlaceCheck {
  const PlaceCheck({required this.note, required this.state});

  factory PlaceCheck.fromJson(Map<String, Object?> json) =>
      _$PlaceCheckFromJson(json);

  @JsonKey(includeIfNull: true)
  final String? note;
  final PlaceCheckState state;

  Map<String, Object?> toJson() => _$PlaceCheckToJson(this);
}
