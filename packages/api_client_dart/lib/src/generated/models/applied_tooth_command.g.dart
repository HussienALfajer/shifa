// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'applied_tooth_command.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AppliedToothCommand _$AppliedToothCommandFromJson(Map<String, dynamic> json) =>
    AppliedToothCommand(
      charges: (json['charges'] as List<dynamic>)
          .map((e) => AppliedToothCharge.fromJson(e as Map<String, dynamic>))
          .toList(),
      commandId: json['commandId'] as String,
      consent: $enumDecodeNullable(_$ConsentStandingEnumMap, json['consent']),
      teeth: json['teeth'] as List<dynamic>,
    );

Map<String, dynamic> _$AppliedToothCommandToJson(
  AppliedToothCommand instance,
) => <String, dynamic>{
  'charges': instance.charges,
  'commandId': instance.commandId,
  'consent': instance.consent,
  'teeth': instance.teeth,
};

const _$ConsentStandingEnumMap = {
  ConsentStanding.none: 'none',
  ConsentStanding.refused: 'refused',
  ConsentStanding.withdrawn: 'withdrawn',
  ConsentStanding.old: 'old',
};
