// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'session_expense_result.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

SessionExpenseResult _$SessionExpenseResultFromJson(
  Map<String, dynamic> json,
) => SessionExpenseResult(
  movement: SessionMovement.fromJson(json['movement'] as Map<String, dynamic>),
  session: Session.fromJson(json['session'] as Map<String, dynamic>),
);

Map<String, dynamic> _$SessionExpenseResultToJson(
  SessionExpenseResult instance,
) => <String, dynamic>{
  'movement': instance.movement,
  'session': instance.session,
};
