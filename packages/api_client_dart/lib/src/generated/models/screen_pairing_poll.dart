// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

part 'screen_pairing_poll.g.dart';

@JsonSerializable()
class ScreenPairingPoll {
  const ScreenPairingPoll({required this.pollToken});

  factory ScreenPairingPoll.fromJson(Map<String, Object?> json) =>
      _$ScreenPairingPollFromJson(json);

  final String pollToken;

  Map<String, Object?> toJson() => _$ScreenPairingPollToJson(this);
}
