// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'resendable_event.dart';

part 'send_message_again.g.dart';

@JsonSerializable()
class SendMessageAgain {
  const SendMessageAgain({required this.commandId, required this.event});

  factory SendMessageAgain.fromJson(Map<String, Object?> json) =>
      _$SendMessageAgainFromJson(json);

  final String commandId;
  final ResendableEvent event;

  Map<String, Object?> toJson() => _$SendMessageAgainToJson(this);
}
