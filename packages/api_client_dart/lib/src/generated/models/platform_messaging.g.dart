// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'platform_messaging.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PlatformMessaging _$PlatformMessagingFromJson(Map<String, dynamic> json) =>
    PlatformMessaging(
      attention: (json['attention'] as List<dynamic>)
          .map((e) => MessagingAttention.fromJson(e as Map<String, dynamic>))
          .toList(),
      clinics: MessagingClinicsToday.fromJson(
        json['clinics'] as Map<String, dynamic>,
      ),
      number: PlatformNumber.fromJson(json['number'] as Map<String, dynamic>),
      stoppedAll: MessagingStoppedAll.fromJson(
        json['stoppedAll'] as Map<String, dynamic>,
      ),
      waiting: (json['waiting'] as num).toInt(),
    );

Map<String, dynamic> _$PlatformMessagingToJson(PlatformMessaging instance) =>
    <String, dynamic>{
      'attention': instance.attention,
      'clinics': instance.clinics,
      'number': instance.number,
      'stoppedAll': instance.stoppedAll,
      'waiting': instance.waiting,
    };
