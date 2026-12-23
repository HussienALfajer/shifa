// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'platform_list_visibility.dart';

part 'platform_list_state.g.dart';

@JsonSerializable()
class PlatformListState {
  const PlatformListState({required this.state, required this.version});

  factory PlatformListState.fromJson(Map<String, Object?> json) =>
      _$PlatformListStateFromJson(json);

  final PlatformListVisibility state;
  @JsonKey(includeIfNull: true)
  final String? version;

  Map<String, Object?> toJson() => _$PlatformListStateToJson(this);
}
