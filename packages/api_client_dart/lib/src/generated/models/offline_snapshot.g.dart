// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'offline_snapshot.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OfflineSnapshot _$OfflineSnapshotFromJson(Map<String, dynamic> json) =>
    OfflineSnapshot(
      appointments: (json['appointments'] as List<dynamic>)
          .map((e) => OfflineAppointment.fromJson(e as Map<String, dynamic>))
          .toList(),
      billing: json['billing'] == null
          ? null
          : OfflineBilling.fromJson(json['billing'] as Map<String, dynamic>),
      cards: (json['cards'] as List<dynamic>)
          .map((e) => QueueCard.fromJson(e as Map<String, dynamic>))
          .toList(),
      counters: (json['counters'] as List<dynamic>)
          .map((e) => OfflineCounter.fromJson(e as Map<String, dynamic>))
          .toList(),
      cursor: json['cursor'] as OfflineCursor,
      date: json['date'] as String,
      deviceId: json['deviceId'] as String?,
      doctors: (json['doctors'] as List<dynamic>)
          .map((e) => QueueDoctor.fromJson(e as Map<String, dynamic>))
          .toList(),
      now: DateTime.parse(json['now'] as String),
      patients: (json['patients'] as List<dynamic>)
          .map((e) => OfflinePatient.fromJson(e as Map<String, dynamic>))
          .toList(),
      playList: json['playList'] == null
          ? null
          : PlayList.fromJson(json['playList'] as Map<String, dynamic>),
      rooms: (json['rooms'] as List<dynamic>)
          .map((e) => OfflineRoom.fromJson(e as Map<String, dynamic>))
          .toList(),
      settings: OfflineSettings.fromJson(
        json['settings'] as Map<String, dynamic>,
      ),
      timeZone: json['timeZone'] as String,
      types: (json['types'] as List<dynamic>)
          .map((e) => OfflineType.fromJson(e as Map<String, dynamic>))
          .toList(),
      voice: json['voice'] == null
          ? null
          : ScreenVoice.fromJson(json['voice'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$OfflineSnapshotToJson(OfflineSnapshot instance) =>
    <String, dynamic>{
      'appointments': instance.appointments,
      'billing': instance.billing,
      'cards': instance.cards,
      'counters': instance.counters,
      'cursor': instance.cursor,
      'date': instance.date,
      'deviceId': instance.deviceId,
      'doctors': instance.doctors,
      'now': instance.now.toIso8601String(),
      'patients': instance.patients,
      'playList': instance.playList,
      'rooms': instance.rooms,
      'settings': instance.settings,
      'timeZone': instance.timeZone,
      'types': instance.types,
      'voice': instance.voice,
    };
