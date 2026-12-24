// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'my_live_statement.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

MyLiveStatement _$MyLiveStatementFromJson(Map<String, dynamic> json) =>
    MyLiveStatement(
      month: json['month'] as StatementMonth,
      share: Money.fromJson(json['share'] as Map<String, dynamic>),
    );

Map<String, dynamic> _$MyLiveStatementToJson(MyLiveStatement instance) =>
    <String, dynamic>{'month': instance.month, 'share': instance.share};
