// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'delay_person.dart';
import 'whats_app_state_name.dart';

part 'delay_audience.g.dart';

@JsonSerializable()
class DelayAudience {
  const DelayAudience({
    required this.alreadyTold,
    required this.automatic,
    required this.call,
    required this.eventOn,
    required this.manual,
    required this.people,
    required this.text,
    required this.total,
    required this.whatsapp,
  });

  factory DelayAudience.fromJson(Map<String, Object?> json) =>
      _$DelayAudienceFromJson(json);

  final int alreadyTold;
  final int automatic;
  final int call;
  final bool eventOn;
  final int manual;
  final List<DelayPerson> people;
  @JsonKey(includeIfNull: true)
  final String? text;
  final int total;
  final WhatsAppStateName whatsapp;

  Map<String, Object?> toJson() => _$DelayAudienceToJson(this);
}
