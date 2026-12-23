// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'order_phrases_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

OrderPhrasesRequest _$OrderPhrasesRequestFromJson(Map<String, dynamic> json) =>
    OrderPhrasesRequest(
      ids: (json['ids'] as List<dynamic>).map((e) => e as String).toList(),
      linkId: json['linkId'] as String,
    );

Map<String, dynamic> _$OrderPhrasesRequestToJson(
  OrderPhrasesRequest instance,
) => <String, dynamic>{'ids': instance.ids, 'linkId': instance.linkId};
