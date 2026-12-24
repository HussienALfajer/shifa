// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'acknowledgement.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

Acknowledgement _$AcknowledgementFromJson(Map<String, dynamic> json) =>
    Acknowledgement(
      at: DateTime.parse(json['at'] as String),
      reason: json['reason'] as String,
    );

Map<String, dynamic> _$AcknowledgementToJson(Acknowledgement instance) =>
    <String, dynamic>{
      'at': instance.at.toIso8601String(),
      'reason': instance.reason,
    };
