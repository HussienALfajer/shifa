// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'messaging_attention.dart';
import 'messaging_clinics_today.dart';
import 'messaging_stopped_all.dart';
import 'platform_number.dart';

part 'platform_messaging.g.dart';

@JsonSerializable()
class PlatformMessaging {
  const PlatformMessaging({
    required this.attention,
    required this.clinics,
    required this.number,
    required this.stoppedAll,
    required this.waiting,
  });

  factory PlatformMessaging.fromJson(Map<String, Object?> json) =>
      _$PlatformMessagingFromJson(json);

  final List<MessagingAttention> attention;
  final MessagingClinicsToday clinics;
  final PlatformNumber number;
  final MessagingStoppedAll stoppedAll;
  final int waiting;

  Map<String, Object?> toJson() => _$PlatformMessagingToJson(this);
}
