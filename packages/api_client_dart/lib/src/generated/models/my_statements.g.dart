// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_statements.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyStatements _$MyStatementsFromJson(Map<String, dynamic> json) => MyStatements(
  items: (json['items'] as List<dynamic>)
      .map((e) => MyStatementHead.fromJson(e as Map<String, dynamic>))
      .toList(),
  live: json['live'] == null
      ? null
      : MyLiveStatement.fromJson(json['live'] as Map<String, dynamic>),
);

Map<String, dynamic> _$MyStatementsToJson(MyStatements instance) =>
    <String, dynamic>{'items': instance.items, 'live': instance.live};
