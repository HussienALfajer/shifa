// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'push_receipts.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PushReceipts _$PushReceiptsFromJson(Map<String, dynamic> json) => PushReceipts(
  messageIds: (json['messageIds'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
);

Map<String, dynamic> _$PushReceiptsToJson(PushReceipts instance) =>
    <String, dynamic>{'messageIds': instance.messageIds};
