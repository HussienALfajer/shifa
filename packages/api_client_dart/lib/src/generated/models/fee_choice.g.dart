// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'fee_choice.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

FeeChoice _$FeeChoiceFromJson(Map<String, dynamic> json) => FeeChoice(
  fell: json['fell'] as bool,
  serviceId: json['serviceId'] as String?,
  shown: Fee.fromJson(json['shown'] as Map<String, dynamic>),
);

Map<String, dynamic> _$FeeChoiceToJson(FeeChoice instance) => <String, dynamic>{
  'fell': instance.fell,
  'serviceId': instance.serviceId,
  'shown': instance.shown,
};
