// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'acknowledged_line.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

AcknowledgedLine _$AcknowledgedLineFromJson(Map<String, dynamic> json) =>
    AcknowledgedLine(
      line: PrescriptionLine.fromJson(json['line'] as Map<String, dynamic>),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
      version: (json['version'] as num).toInt(),
    );

Map<String, dynamic> _$AcknowledgedLineToJson(AcknowledgedLine instance) =>
    <String, dynamic>{
      'line': instance.line,
      'updatedAt': instance.updatedAt.toIso8601String(),
      'version': instance.version,
    };
