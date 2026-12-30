// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'paper_answered.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PaperAnswered _$PaperAnsweredFromJson(Map<String, dynamic> json) =>
    PaperAnswered(
      plan: PlanCopy.fromJson(json['plan'] as Map<String, dynamic>),
      stillBooked: (json['stillBooked'] as List<dynamic>)
          .map((e) => StillBooked.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$PaperAnsweredToJson(PaperAnswered instance) =>
    <String, dynamic>{
      'plan': instance.plan,
      'stillBooked': instance.stillBooked,
    };
