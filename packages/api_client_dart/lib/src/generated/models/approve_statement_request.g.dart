// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'approve_statement_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

ApproveStatementRequest _$ApproveStatementRequestFromJson(
  Map<String, dynamic> json,
) => ApproveStatementRequest(
  commandId: json['commandId'] as String,
  expectTotal: Money.fromJson(json['expectTotal'] as Map<String, dynamic>),
  acceptNoRule: json['acceptNoRule'] as bool?,
);

Map<String, dynamic> _$ApproveStatementRequestToJson(
  ApproveStatementRequest instance,
) => <String, dynamic>{
  'acceptNoRule': ?instance.acceptNoRule,
  'commandId': instance.commandId,
  'expectTotal': instance.expectTotal,
};
