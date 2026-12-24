// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:json_annotation/json_annotation.dart';

import 'offline_appointment.dart';
import 'offline_billing.dart';
import 'offline_counter.dart';
import 'offline_cursor.dart';
import 'offline_patient.dart';
import 'offline_room.dart';
import 'offline_settings.dart';
import 'offline_type.dart';
import 'play_list.dart';
import 'queue_card.dart';
import 'queue_doctor.dart';
import 'screen_voice.dart';

part 'offline_snapshot.g.dart';

@JsonSerializable()
class OfflineSnapshot {
  const OfflineSnapshot({
    required this.appointments,
    required this.billing,
    required this.cards,
    required this.counters,
    required this.cursor,
    required this.date,
    required this.deviceId,
    required this.doctors,
    required this.now,
    required this.patients,
    required this.playList,
    required this.rooms,
    required this.settings,
    required this.timeZone,
    required this.types,
    required this.voice,
  });

  factory OfflineSnapshot.fromJson(Map<String, Object?> json) =>
      _$OfflineSnapshotFromJson(json);

  final List<OfflineAppointment> appointments;
  @JsonKey(includeIfNull: true)
  final OfflineBilling? billing;
  final List<QueueCard> cards;
  final List<OfflineCounter> counters;
  final OfflineCursor cursor;
  final String date;
  @JsonKey(includeIfNull: true)
  final String? deviceId;
  final List<QueueDoctor> doctors;
  final DateTime now;
  final List<OfflinePatient> patients;
  @JsonKey(includeIfNull: true)
  final PlayList? playList;
  final List<OfflineRoom> rooms;
  final OfflineSettings settings;
  final String timeZone;
  final List<OfflineType> types;
  @JsonKey(includeIfNull: true)
  final ScreenVoice? voice;

  Map<String, Object?> toJson() => _$OfflineSnapshotToJson(this);
}
