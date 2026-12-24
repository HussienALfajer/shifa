// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'live_statement.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

LiveStatement _$LiveStatementFromJson(Map<String, dynamic> json) =>
    LiveStatement(
      liveForDoctor: json['liveForDoctor'] as bool,
      memberId: json['memberId'] as String,
    );

Map<String, dynamic> _$LiveStatementToJson(LiveStatement instance) =>
    <String, dynamic>{
      'liveForDoctor': instance.liveForDoctor,
      'memberId': instance.memberId,
    };
