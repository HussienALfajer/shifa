// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'message_wordings.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MessageWordings _$MessageWordingsFromJson(Map<String, dynamic> json) =>
    MessageWordings(
      event: $enumDecode(_$ClinicEventEnumMap, json['event']),
      items: (json['items'] as List<dynamic>).map((e) => e as String).toList(),
      maxLength: (json['maxLength'] as num).toInt(),
      original: (json['original'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      placeholders: (json['placeholders'] as List<dynamic>)
          .map((e) => MessagePlaceholder.fromJson(e as Map<String, dynamic>))
          .toList(),
      sample: (json['sample'] as List<dynamic>)
          .map((e) => MessageSampleValue.fromJson(e as Map<String, dynamic>))
          .toList(),
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$MessageWordingsToJson(MessageWordings instance) =>
    <String, dynamic>{
      'event': instance.event,
      'items': instance.items,
      'maxLength': instance.maxLength,
      'original': instance.original,
      'placeholders': instance.placeholders,
      'sample': instance.sample,
      'version': instance.version,
    };

const _$ClinicEventEnumMap = {
  ClinicEvent.booked: 'booked',
  ClinicEvent.moved: 'moved',
  ClinicEvent.cancelled: 'cancelled',
  ClinicEvent.reminder: 'reminder',
  ClinicEvent.reminderSoon: 'reminder_soon',
  ClinicEvent.delay: 'delay',
  ClinicEvent.delayCleared: 'delay_cleared',
  ClinicEvent.followUp: 'follow_up',
  ClinicEvent.installment: 'installment',
};
