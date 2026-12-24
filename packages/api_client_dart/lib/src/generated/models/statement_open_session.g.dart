// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'statement_open_session.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

StatementOpenSession _$StatementOpenSessionFromJson(
  Map<String, dynamic> json,
) => StatementOpenSession(
  branchDay: json['branchDay'] as String,
  memberName: json['memberName'] as String?,
  sessionId: json['sessionId'] as String,
);

Map<String, dynamic> _$StatementOpenSessionToJson(
  StatementOpenSession instance,
) => <String, dynamic>{
  'branchDay': instance.branchDay,
  'memberName': instance.memberName,
  'sessionId': instance.sessionId,
};
