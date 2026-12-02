// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'queue_screen_list.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

QueueScreenList _$QueueScreenListFromJson(Map<String, dynamic> json) =>
    QueueScreenList(
      items: (json['items'] as List<dynamic>)
          .map((e) => QueueScreen.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$QueueScreenListToJson(QueueScreenList instance) =>
    <String, dynamic>{'items': instance.items};
