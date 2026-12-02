// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'screen_pairing_status.dart';

part 'screen_pairing_state.g.dart';

@JsonSerializable()
class ScreenPairingState {
  const ScreenPairingState({required this.status, this.deviceToken});

  factory ScreenPairingState.fromJson(Map<String, Object?> json) =>
      _$ScreenPairingStateFromJson(json);

  @JsonKey(includeIfNull: false)
  final String? deviceToken;
  final ScreenPairingStatus status;

  Map<String, Object?> toJson() => _$ScreenPairingStateToJson(this);
}
