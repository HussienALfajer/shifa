// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'waiting_statements.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

WaitingStatements _$WaitingStatementsFromJson(Map<String, dynamic> json) =>
    WaitingStatements(
      items: (json['items'] as List<dynamic>)
          .map((e) => StatementHead.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$WaitingStatementsToJson(WaitingStatements instance) =>
    <String, dynamic>{'items': instance.items};
